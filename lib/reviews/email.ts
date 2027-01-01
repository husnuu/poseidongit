import { sendAdminNotificationEmail, sendCustomerEmail } from '@/lib/email'
import {
  emailButton,
  emailFeatures,
  emailHeading,
  emailIntro,
  emailNote,
  emailPhoto,
  emailRows,
  emailSmall,
  emailStars,
  esc,
  gap,
  renderEmail,
} from '@/lib/emailLayout'
import { getEmailBaseUrl } from '@/lib/siteUrls'
import { withLocalePath } from '@/lib/i18n/paths'
import type { SiteLocale } from '@/lib/i18n/config'
import { REVIEW_EMAIL_TEXT, reviewDateLabel } from './text'
import type { GuestReview, ReviewRequest } from './types'

/** Tur sonrası değerlendirme daveti e-postası. */

export function reviewPageUrl(token: string, locale: SiteLocale): string {
  return `${getEmailBaseUrl()}${withLocalePath(locale, `/degerlendirme/${token}`)}`
}

export function buildReviewRequestEmail(
  req: Pick<ReviewRequest, 'token' | 'locale' | 'firstName' | 'tourTitle' | 'tourDate'>,
  photoUrl?: string
): {
  subject: string
  html: string
  text: string
  url: string
} {
  const t = REVIEW_EMAIL_TEXT[req.locale]
  const url = reviewPageUrl(req.token, req.locale)
  const name = (req.firstName ?? '').trim().split(/\s+/)[0] ?? ''
  const tour = (req.tourTitle ?? '').trim() || 'Poseidon'
  const date = reviewDateLabel(req.tourDate, req.locale)

  const html = renderEmail({
    locale: req.locale,
    title: t.subject(tour),
    preheader: t.preheader,
    footNote: t.footnote,
    sections: [
      emailIntro({ title: t.heading(name), text: t.body(tour, date) }) + (photoUrl ? gap(24) + emailPhoto(photoUrl, tour) : ''),
      emailHeading(t.rateLabel, req.locale) +
        emailStars([1, 2, 3, 4, 5].map((n) => `${url}?puan=${n}`)) +
        gap(18) +
        emailButton(t.cta, url) +
        gap(20) +
        emailFeatures([{ icon: 'camera', text: t.photoNote }]) +
        gap(18) +
        emailSmall(`<strong style="font-size:15px;color:#131719;">${esc(t.signoff)}</strong>`),
    ],
  })

  const text = [t.heading(name), '', t.body(tour, date), t.photoNote, '', `${t.cta}: ${url}`, '', t.footnote, t.signoff].join('\n')
  return { subject: t.subject(tour), html, text, url }
}

export async function sendReviewRequestEmail(req: ReviewRequest): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!req.email) return { ok: false, error: 'E-posta adresi yok' }
  const mail = buildReviewRequestEmail(req)
  const res = await sendCustomerEmail({
    to: req.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    logContext: `review-request ${req.bookingId}`,
  })
  return res.ok ? { ok: true } : { ok: false, error: res.error }
}

/** Yeni yorum gelince yöneticilere kısa bildirim. */
export async function notifyAdminsNewReview(review: GuestReview): Promise<void> {
  const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating)
  const admin = `${getEmailBaseUrl()}/admin/yorumlar`
  const statusLabel =
    review.status === 'published'
      ? 'Sitede yayımlandı'
      : review.status === 'pending'
        ? 'Onayınızı bekliyor'
        : review.consentPublic
          ? 'Yalnızca ekip görüyor (1–3 puan)'
          : 'Yalnızca ekip görüyor (misafir sitede gösterilmesini istemedi)'
  const html = renderEmail({
    locale: 'tr',
    audience: 'admin',
    title: 'Yeni misafir yorumu',
    preheader: `${review.rating}/5 · ${review.tourTitle ?? 'Tur'}`,
    sections: [
      emailIntro({ title: 'Yeni misafir yorumu', text: review.tourTitle ?? 'Tur' }) +
        gap(14) +
        `<p style="margin:0;font-size:28px;line-height:32px;letter-spacing:3px;color:#f5a623;">${stars}</p>` +
        (review.comment ? gap(18) + emailNote(review.displayName, review.comment) : '') +
        gap(20) +
        emailButton('Yönetim panelinde aç', admin),
      emailRows([
        { icon: 'user', label: 'Misafir', value: review.displayName },
        { icon: 'calendar', label: 'Tur tarihi', value: reviewDateLabel(review.tourDate, 'tr') },
        { icon: 'camera', label: 'Fotoğraf', value: review.photos.length ? `${review.photos.length} fotoğraf` : '' },
        { icon: 'shield', label: 'Durum', value: statusLabel },
      ]),
    ],
  })
  await sendAdminNotificationEmail({
    subject: `Yeni yorum: ${review.rating}/5 · ${review.tourTitle ?? 'Tur'}`,
    html,
    logContext: `review ${review.id}`,
  }).catch((e) => console.error('[reviews] yönetici bildirimi gönderilemedi', e))
}
