import { sendAdminNotificationEmail, sendCustomerEmail } from '@/lib/email'
import { getEmailBaseUrl } from '@/lib/siteUrls'
import { withLocalePath } from '@/lib/i18n/paths'
import type { SiteLocale } from '@/lib/i18n/config'
import { REVIEW_EMAIL_TEXT, reviewDateLabel } from './text'
import type { GuestReview, ReviewRequest } from './types'

/** Tur sonrası değerlendirme daveti e-postası. */

const BRAND = '#2168b8'
const INK = '#131719'
const BODY = '#3d4651'
const MUTED = '#6b7480'
const LINE = '#e4e8ee'
const PAGE = '#f2f5f9'
const STAR = '#f5a623'

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

export function reviewPageUrl(token: string, locale: SiteLocale): string {
  return `${getEmailBaseUrl()}${withLocalePath(locale, `/degerlendirme/${token}`)}`
}

function siteLabel(): string {
  return process.env.NEXT_PUBLIC_SITE_NAME?.trim() || 'Poseidon Çeşme Tekne Turu'
}

export function buildReviewRequestEmail(req: Pick<ReviewRequest, 'token' | 'locale' | 'firstName' | 'tourTitle' | 'tourDate'>): {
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
  const stars = [1, 2, 3, 4, 5]
    .map(
      (n) =>
        `<td style="padding:0 3px;"><a href="${esc(`${url}?puan=${n}`)}" target="_blank" style="display:block;font-size:34px;line-height:40px;color:${STAR};text-decoration:none;" aria-label="${n}/5">&#9733;</a></td>`
    )
    .join('')

  const html = `<!DOCTYPE html>
<html lang="${req.locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>${esc(t.subject(tour))}</title>
</head>
<body style="margin:0;padding:0;background:${PAGE};font-family:'Plus Jakarta Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(t.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAGE};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;border-collapse:separate;">

  <tr><td style="background:${BRAND};height:4px;line-height:4px;font-size:0;border-radius:10px 10px 0 0;">&nbsp;</td></tr>

  <tr><td style="background:#ffffff;padding:26px 30px 6px;text-align:center;border-left:1px solid ${LINE};border-right:1px solid ${LINE};">
    <p style="margin:0;font-size:15px;font-weight:800;letter-spacing:0.01em;color:${BRAND};">${esc(siteLabel())}</p>
  </td></tr>

  <tr><td style="background:#ffffff;padding:18px 30px 4px;text-align:center;border-left:1px solid ${LINE};border-right:1px solid ${LINE};">
    <p style="margin:0;font-size:22px;line-height:1.3;font-weight:800;color:${INK};">${esc(t.heading(name))}</p>
    <p style="margin:14px 0 0;font-size:15px;line-height:1.6;color:${BODY};">${esc(t.body(tour, date))}</p>
  </td></tr>

  <tr><td style="background:#ffffff;padding:22px 30px 6px;text-align:center;border-left:1px solid ${LINE};border-right:1px solid ${LINE};">
    <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${MUTED};">${esc(t.rateLabel)}</p>
    <table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr>${stars}</tr></table>
  </td></tr>

  <tr><td style="background:#ffffff;padding:16px 30px 8px;border-left:1px solid ${LINE};border-right:1px solid ${LINE};">
    <a href="${esc(url)}" target="_blank"
       style="display:block;background:${BRAND};color:#ffffff!important;font-size:15px;font-weight:800;text-decoration:none;text-align:center;padding:15px 22px;border-radius:8px;">
      ${esc(t.cta)}
    </a>
    <p style="margin:12px 0 0;font-size:13px;line-height:1.5;color:${BODY};text-align:center;">${esc(t.photoNote)}</p>
  </td></tr>

  <tr><td style="background:#ffffff;padding:18px 30px 26px;border-left:1px solid ${LINE};border-right:1px solid ${LINE};text-align:center;">
    <p style="margin:0;font-size:14px;font-weight:700;color:${INK};">${esc(t.signoff)}</p>
  </td></tr>

  <tr><td style="background:#eef1f5;padding:16px 30px;border:1px solid ${LINE};border-top:none;border-radius:0 0 10px 10px;text-align:center;">
    <p style="margin:0;font-size:12px;line-height:1.5;color:${MUTED};">${esc(t.footnote)}</p>
    <p style="margin:6px 0 0;font-size:11px;color:${MUTED};">&copy; ${new Date().getFullYear()} ${esc(siteLabel())}</p>
  </td></tr>

</table>
</td></tr>
</table>
</body>
</html>`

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
  const html = `<!DOCTYPE html><html lang="tr"><body style="margin:0;padding:24px;background:${PAGE};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid ${LINE};border-radius:10px;">
<tr><td style="padding:22px 26px;">
  <p style="margin:0;font-size:13px;color:${MUTED};">Yeni misafir yorumu</p>
  <p style="margin:6px 0 0;font-size:17px;font-weight:700;color:${INK};">${esc(review.tourTitle ?? 'Tur')}</p>
  <p style="margin:4px 0 0;font-size:13px;color:${MUTED};">${esc(review.displayName)} · ${esc(reviewDateLabel(review.tourDate, 'tr'))}</p>
  <p style="margin:14px 0 0;font-size:22px;letter-spacing:2px;color:${STAR};">${stars}</p>
  ${review.comment ? `<p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:${BODY};white-space:pre-line;">${esc(review.comment)}</p>` : ''}
  ${review.photos.length ? `<p style="margin:10px 0 0;font-size:13px;color:${MUTED};">${review.photos.length} fotoğraf eklendi</p>` : ''}
  <p style="margin:14px 0 0;font-size:13px;color:${BODY};">Durum: <strong>${esc(statusLabel)}</strong></p>
  <a href="${esc(admin)}" style="display:inline-block;margin-top:16px;background:${BRAND};color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:10px 16px;border-radius:8px;">Yönetim panelinde aç</a>
</td></tr></table></body></html>`
  await sendAdminNotificationEmail({
    subject: `Yeni yorum: ${review.rating}/5 · ${review.tourTitle ?? 'Tur'}`,
    html,
    logContext: `review ${review.id}`,
  }).catch((e) => console.error('[reviews] yönetici bildirimi gönderilemedi', e))
}
