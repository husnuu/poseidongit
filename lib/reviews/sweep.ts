import { randomBytes } from 'crypto'
import { revalidateTag } from 'next/cache'
import { supabase } from '@/lib/supabase'
import { todayStrIstanbul } from '@/lib/istanbulTime'
import { isSiteLocale, type SiteLocale } from '@/lib/i18n/config'
import { normalizeBookingFlowLocale } from '@/lib/i18n/bookingFlowLocale'
import { fetchTourHeroImageUrl, sendCustomerEmailBatch } from '@/lib/email'
import {
  createRequest,
  existingRequestBookingIds,
  findRequestByBooking,
  getReviewSettings,
  listRetryableRequests,
  listUntranslatedReviews,
  updateRequest,
  updateReview,
} from './db'
import { buildReviewRequestEmail } from './email'
import { isTranslationConfigured, translateReview } from './translate'
import { GUEST_REVIEWS_TAG } from './public'
import type { GuestReview, ReviewRequest } from './types'

/**
 * Tur sonrası değerlendirme davetleri. Günlük görev, dünden geriye 3 günlük
 * turların ödenmiş/onaylı rezervasyonlarına (rezervasyon başına bir kez)
 * davet e-postası gönderir. Tur günü gönderilmez: akşam turları sürerken
 * e-posta gitmesin diye ertesi sabah gönderilir.
 */

const LOOKBACK_DAYS = 3
const MAX_ATTEMPTS = 3
const MAX_NEW_PER_RUN = 400
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

type BookingLite = {
  id: string
  status: string | null
  tour_id: string | null
  tour_title: string | null
  date: string | null
  customer_first_name: string | null
  customer_last_name: string | null
  customer_email: string | null
  ui_locale: string | null
  refund_status: string | null
  manual_source: string | null
  checked_in_at: string | null
}

const BOOKING_COLUMNS =
  'id,status,tour_id,tour_title,date,customer_first_name,customer_last_name,customer_email,ui_locale,refund_status,manual_source,checked_in_at'

function shiftDay(day: string, delta: number): string {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + delta)
  return d.toISOString().slice(0, 10)
}

function bookingLocale(raw: string | null): SiteLocale {
  const v = (raw ?? '').trim().toLowerCase()
  if (isSiteLocale(v)) return v
  const flow = normalizeBookingFlowLocale(raw)
  return isSiteLocale(flow) ? flow : 'tr'
}

export function newReviewToken(): string {
  return randomBytes(24).toString('base64url')
}

/** Davet gönderilemeyecek rezervasyonlar için neden; uygunsa null. */
function ineligibleReason(b: BookingLite, opts: { requireCheckin: boolean }): string | null {
  if (!['paid', 'confirmed'].includes((b.status ?? '').toLowerCase())) return 'Rezervasyon ödenmiş/onaylı değil'
  if ((b.refund_status ?? '') === 'refunded') return 'Rezervasyon iade edilmiş'
  if ((b.manual_source ?? '') === 'agency') return 'Acente rezervasyonu (e-posta acenteye ait olabilir)'
  if (!b.customer_email || !EMAIL_RE.test(b.customer_email.trim())) return 'Geçerli e-posta adresi yok'
  if (opts.requireCheckin && !b.checked_in_at) return 'Check-in yapılmamış'
  return null
}

function requestInput(b: BookingLite, createdBy: string) {
  return {
    bookingId: b.id,
    token: newReviewToken(),
    tourId: b.tour_id,
    tourTitle: b.tour_title,
    tourDate: (b.date ?? '').slice(0, 10) || null,
    firstName: b.customer_first_name,
    lastName: b.customer_last_name,
    email: (b.customer_email ?? '').trim(),
    locale: bookingLocale(b.ui_locale),
    createdBy,
  }
}

/** Davetleri gönderir ve sonuçlarını kaydeder. */
async function deliver(requests: ReviewRequest[]): Promise<{ sent: number; failed: number }> {
  if (requests.length === 0) return { sent: 0, failed: 0 }
  // Aynı turun fotoğrafı bir kez sorulur.
  const tourIds = [...new Set(requests.flatMap((r) => (r.tourId ? [r.tourId] : [])))]
  const photos = new Map(await Promise.all(tourIds.map(async (id) => [id, await fetchTourHeroImageUrl(id)] as const)))
  const mails = requests.map((r) => {
    const m = buildReviewRequestEmail(r, r.tourId ? photos.get(r.tourId) : undefined)
    return { to: r.email ?? '', subject: m.subject, html: m.html, text: m.text }
  })
  const results = await sendCustomerEmailBatch(mails)
  let sent = 0
  let failed = 0
  const now = new Date().toISOString()
  for (let i = 0; i < requests.length; i++) {
    const r = requests[i]
    const res = results[i]
    if (res?.ok) {
      sent += 1
      await updateRequest(r.id, { status: 'sent', attempts: r.attempts + 1, sentAt: now, error: null })
    } else {
      failed += 1
      await updateRequest(r.id, { status: 'failed', attempts: r.attempts + 1, error: (res && !res.ok ? res.error : 'Bilinmeyen hata').slice(0, 300) })
    }
  }
  return { sent, failed }
}

export type RequestSweepSummary = {
  window: { from: string; to: string }
  bookings: number
  created: number
  sent: number
  failed: number
  retried: number
  skipped: Record<string, number>
  disabled?: boolean
}

export async function runReviewRequestSweep(): Promise<RequestSweepSummary> {
  const today = todayStrIstanbul()
  const window = { from: shiftDay(today, -LOOKBACK_DAYS), to: shiftDay(today, -1) }
  const settings = await getReviewSettings()
  if (!settings.requestsEnabled) {
    return { window, bookings: 0, created: 0, sent: 0, failed: 0, retried: 0, skipped: {}, disabled: true }
  }

  const { data, error } = await supabase
    .from('bookings')
    .select(BOOKING_COLUMNS)
    .gte('date', window.from)
    .lte('date', window.to)
    .in('status', ['paid', 'confirmed'])
    .limit(3000)
  if (error) throw new Error(`[reviews/sweep] bookings: ${error.message}`)
  const bookings = (data ?? []) as BookingLite[]

  const existing = await existingRequestBookingIds(bookings.map((b) => b.id))
  const skipped: Record<string, number> = {}
  const fresh: ReviewRequest[] = []
  for (const b of bookings) {
    if (existing.has(b.id)) continue
    const reason = ineligibleReason(b, { requireCheckin: settings.requireCheckin })
    if (reason) {
      skipped[reason] = (skipped[reason] ?? 0) + 1
      continue
    }
    if (fresh.length >= MAX_NEW_PER_RUN) break
    const created = await createRequest(requestInput(b, 'cron'))
    if (created) fresh.push(created)
  }

  // Önceki çalışmalarda gönderilemeyenler (ör. e-posta servisi geçici hata verdi).
  const freshIds = new Set(fresh.map((r) => r.id))
  const retry = (await listRetryableRequests(MAX_ATTEMPTS, 200)).filter(
    (r) => !freshIds.has(r.id) && r.tourDate != null && r.tourDate >= shiftDay(today, -7)
  )

  const a = await deliver(fresh)
  const b = await deliver(retry)
  return {
    window,
    bookings: bookings.length,
    created: fresh.length,
    sent: a.sent + b.sent,
    failed: a.failed + b.failed,
    retried: retry.length,
    skipped,
  }
}

export type ManualSendResult =
  | { ok: true; request: ReviewRequest; resent: boolean }
  | { ok: false; error: string; status: number }

/** Yönetim panelinden tek rezervasyona davet (ilk kez veya yeniden). */
export async function sendReviewRequestForBooking(bookingId: string, actor: string): Promise<ManualSendResult> {
  const { data, error } = await supabase.from('bookings').select(BOOKING_COLUMNS).eq('id', bookingId).maybeSingle()
  if (error) throw new Error(`[reviews/manual] booking: ${error.message}`)
  const b = data as BookingLite | null
  if (!b) return { ok: false, error: 'Rezervasyon bulunamadı.', status: 404 }
  const reason = ineligibleReason(b, { requireCheckin: false })
  if (reason) return { ok: false, error: `Davet gönderilemez: ${reason.toLowerCase()}.`, status: 409 }

  let request = await findRequestByBooking(b.id)
  const resent = Boolean(request)
  if (!request) request = await createRequest(requestInput(b, actor))
  if (!request) request = await findRequestByBooking(b.id)
  if (!request) return { ok: false, error: 'Davet oluşturulamadı.', status: 500 }

  const res = await deliver([request])
  if (res.sent !== 1) return { ok: false, error: 'E-posta gönderilemedi. Ayrıntı davet listesinde.', status: 502 }
  return { ok: true, request: (await findRequestByBooking(b.id)) ?? request, resent }
}

/** Tek yorumu çevirip kaydeder. Hata olursa yorumda saklanır; günlük görev tekrar dener. */
export async function translateAndSave(review: GuestReview): Promise<GuestReview> {
  if (!review.comment) return review
  if (!isTranslationConfigured()) return review
  try {
    const t = await translateReview(review.comment)
    const saved = await updateReview(review.id, {
      originalLanguage: t.originalLanguage,
      translations: t.translations,
      translatedAt: new Date().toISOString(),
      translationError: null,
    })
    if (saved.status === 'published') revalidateTag(GUEST_REVIEWS_TAG)
    return saved
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[reviews/translate]', review.id, msg)
    return updateReview(review.id, { translationError: msg.slice(0, 300) }).catch(() => review)
  }
}

export async function translatePendingReviews(limit = 25): Promise<{ translated: number; failed: number; skipped?: string }> {
  if (!isTranslationConfigured()) return { translated: 0, failed: 0, skipped: 'ANTHROPIC_API_KEY yok' }
  const pending = await listUntranslatedReviews(limit)
  let translated = 0
  let failed = 0
  for (const r of pending) {
    const saved = await translateAndSave(r)
    if (saved.translatedAt) translated += 1
    else failed += 1
  }
  return { translated, failed }
}
