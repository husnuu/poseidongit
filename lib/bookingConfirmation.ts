/**
 * Rezervasyon onay sayfası — /payment/success ve /rezervasyon/onaylandi tarafından paylaşılan
 * tek veri kaynağı. Supabase booking satırını + Sanity tur meta verisini birleştirip
 * BookingConfirmationView'ün ihtiyaç duyduğu tüm alanları üretir.
 */
import { supabase } from '@/lib/supabase'
import { client } from '@/lib/sanity'
import { tourImageAndPickupQuery, siteSettingsWhatsappQuery } from '@/lib/queries'
import { normalizeMealPreferenceColumn, firstClassLocasFromRow, type SupabaseBookingRow } from '@/lib/bookingsSupabase'
import { normalizeAdditionalTravelersFromStorage } from '@/lib/bookingAdditionalTravelers'
import { isYachtDepositBooking } from '@/lib/yachtDepositBooking'
import { buildGoogleCalendarUrl } from '@/lib/calendar'
import { withLocalePath } from '@/lib/i18n/paths'
import { getSiteBaseUrl } from '@/lib/siteUrls'
import { formatTicketDate } from '@/lib/voucher/formatTicketDate'
import { buildWhatsAppHref } from '@/lib/buildWhatsAppHref'
import { timeMinutesBefore } from '@/lib/boardingTime'
import { computeRefundEligibility, REFUND_REQUEST_MIN_HOURS } from '@/lib/bookings/refundEligibility'
import { formatParticipantCountsLine } from '@/lib/i18n/bookingFlowLocale'
import { supportContact } from '@/lib/supportContact'
import { getMapPoint, type TourMapPoint } from '@/lib/tourMeetingPoint'
import { tourHeroImageUrl } from '@/lib/tourPhoto'
import type { SiteLocale } from '@/lib/i18n/config'

/** ui_locale sütunundan sadece desteklenen dilleri kabul eder; diğerleri (veya boş) TR'ye düşer. */
export function confirmationLocaleFromBooking(uiLocale: string | null | undefined): SiteLocale {
  if (uiLocale === 'en' || uiLocale === 'de') return uiLocale
  return 'tr'
}

export interface BookingConfirmationGuest {
  name: string
  firstName: string
  lastName: string
  mealLabel?: string
  isPrimary: boolean
}

export interface BookingConfirmationData {
  bookingId: string
  locale: SiteLocale
  isYachtDeposit: boolean
  status: string
  isPaid: boolean
  isPendingCash: boolean
  isFailed: boolean
  isCancelled: boolean
  reference: string
  tourId: string
  classId: string
  firstClassLocas: string[]
  refundStatus: string | null
  tourTitle: string
  /** Turun ana fotoğrafı (geniş kırpılmış); yat kaporalarında yok. */
  tourPhotoUrl: string | null
  dateFormatted: string
  weekday: string
  dateRaw: string
  time?: string
  boardingStartTime?: string
  latestBoardingTime?: string
  meetingPoint: string
  mapLink?: string
  /** Buluşma noktası haritası — tur sayfasındakiyle aynı konum. */
  map: TourMapPoint | null
  className: string
  counts: { adult: number; child: number; infant: number }
  totalPax: number
  /** "2 Yetişkin, 1 Çocuk" */
  guestsLine: string
  guests: BookingConfirmationGuest[]
  mealCounts: { label: string; count: number }[]
  totalPrice: number
  paidAmount: number | null
  remainingAtDoor: number
  /** true: kapora online ödendi, kalan tutar turdan sonra/gün nakit alınacak (tamamı ödenmiş değil). */
  hasDepositRemaining: boolean
  currency: string
  paidAt: string | null
  customerFirstName: string
  customerEmail: string
  accessToken: string
  qrUrl: string | null
  ticketPath: string | null
  pdfPath: string | null
  manageUrl: string
  homeUrl: string
  menuUrl: string
  /** Rezervasyon NestPay üzerinden online ödenmiş mi (iade talebi gönderilebilmesi için şart). */
  isOnlinePaid: boolean
  /** Tur kalkışına 24 saatten fazla var mı (iade talebi penceresi açık mı) — /rezervasyon/yonet ile aynı kural. */
  refundWindowOpen: boolean
  /** İade talebi gönderilebilecek son an (kalkıştan 24 saat önce), kullanıcıya gösterilecek metin. */
  refundDeadlineLabel: string | null
  googleCalendarUrl: string | null
  icsUrl: string | null
  whatsappHref: string | null
  supportPhone: string
  supportEmail: string
}

type TourMeta = {
  mainImage?: { asset?: { _ref?: string } } | null
  meetingPoint?: string | null
  quickFacts?: { meetingLocation?: string | null; startTime?: string | null; returnTime?: string | null } | null
  whereSection?: { meetingPointAddress?: string | null; locationMapLink?: string | null; mapEmbedUrl?: string | null } | null
  deposit?: { enabled?: boolean; type?: string; value?: number } | null
}

function resolvePaidAmount(
  totalPrice: number,
  status: string,
  paidNowStored: number | undefined,
  tourMeta: TourMeta | null
): number | null {
  if (typeof paidNowStored === 'number' && paidNowStored > 0) return paidNowStored
  const st = status.toLowerCase()
  if (st !== 'paid' && st !== 'confirmed') return null
  if (totalPrice <= 0) return null
  const dep = tourMeta?.deposit
  if (dep?.enabled && dep.value != null) {
    return dep.type === 'percentage' ? Math.round((totalPrice * dep.value) / 100) : Math.round(dep.value)
  }
  return totalPrice
}

const DATE_TAG: Record<SiteLocale, string> = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }

function weekdayLabel(dateStr: string, locale: SiteLocale): string {
  const d = new Date(`${dateStr.slice(0, 10)}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  const day = d.toLocaleDateString(DATE_TAG[locale], { weekday: 'long', timeZone: 'UTC' })
  return day.charAt(0).toLocaleUpperCase(DATE_TAG[locale]) + day.slice(1)
}

/** `computeRefundEligibility` ile birebir aynı kalkış-zamanı hesabı; sadece sınırı okunabilir metne çevirir. */
function resolveRefundDeadlineLabel(dateStr: string, timeStr: string | undefined, locale: SiteLocale): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null
  const t = typeof timeStr === 'string' && /^\d{2}:\d{2}/.test(timeStr) ? timeStr.slice(0, 5) : '12:00'
  const tourTime = new Date(`${dateStr}T${t}:00.000Z`).getTime() - 3 * 60 * 60 * 1000
  const deadline = tourTime - REFUND_REQUEST_MIN_HOURS * 60 * 60 * 1000
  return new Date(deadline).toLocaleString(DATE_TAG[locale], {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Istanbul',
  })
}

async function resolveWhatsappHref(reference: string): Promise<string | null> {
  let whatsapp: string | null | undefined
  try {
    const row = await client.fetch<{ whatsapp?: string | null } | null>(siteSettingsWhatsappQuery)
    whatsapp = row?.whatsapp ?? null
  } catch {
    whatsapp = null
  }
  const base = buildWhatsAppHref(whatsapp)
  if (!base) return null
  const text = `Merhaba, rezervasyonum hakkında bir sorum var. Rezervasyon no: ${reference}`
  return `${base}?text=${encodeURIComponent(text)}`
}

export async function getBookingConfirmationData(
  bookingId: string,
  localeOverride?: SiteLocale
): Promise<BookingConfirmationData | null> {
  const { data, error } = await supabase.from('bookings').select('*').eq('id', bookingId).maybeSingle()
  if (error || !data) return null

  const row = data as SupabaseBookingRow
  const locale = localeOverride ?? confirmationLocaleFromBooking(row.ui_locale ?? null)
  const isYachtDeposit = isYachtDepositBooking(row)
  const status = String(row.status ?? 'pending').toLowerCase()
  const isPaid = status === 'paid' || status === 'confirmed'
  const isFailed = status === 'failed'
  const isCancelled = status === 'cancelled'
  const totalPrice = Number(row.total_price ?? 0)
  const isPendingCash =
    !isPaid && !isFailed && !isCancelled && (row.paid_now == null || Number(row.paid_now) === 0) && totalPrice > 0

  const tourId = typeof row.tour_id === 'string' ? row.tour_id.trim() : ''
  let tourMeta: TourMeta | null = null
  if (!isYachtDeposit && tourId) {
    try {
      tourMeta = await client.fetch<TourMeta | null>(tourImageAndPickupQuery, { tourId })
    } catch {
      tourMeta = null
    }
  }

  const dateRaw = String(row.date ?? '')
  const time = row.time != null ? String(row.time).trim() || undefined : undefined
  const displayTime = time || tourMeta?.quickFacts?.startTime?.trim() || undefined
  const meetingPoint =
    tourMeta?.meetingPoint?.trim() ||
    tourMeta?.whereSection?.meetingPointAddress?.trim() ||
    String(row.meeting_point ?? '').trim() ||
    '—'
  const mapLink = tourMeta?.whereSection?.locationMapLink?.trim() || undefined

  const counts = {
    adult: Number(row.adult_count ?? 0),
    child: Number(row.child_count ?? 0),
    infant: Number(row.infant_count ?? 0),
  }
  const totalPax = counts.adult + counts.child + counts.infant

  const customerFirstName = String(row.customer_first_name ?? '').trim()
  const customerName = [row.customer_first_name, row.customer_last_name].filter(Boolean).join(' ').trim() || '—'
  const mealPreference = normalizeMealPreferenceColumn(row.meal_preference)
  const additionalTravelers = normalizeAdditionalTravelersFromStorage(row.additional_travelers)

  const guests: BookingConfirmationGuest[] = [
    {
      name: customerName,
      firstName: String(row.customer_first_name ?? '').trim(),
      lastName: String(row.customer_last_name ?? '').trim(),
      mealLabel: mealPreference?.label,
      isPrimary: true,
    },
    ...additionalTravelers.map((t) => ({
      name: [t.firstName, t.lastName].filter(Boolean).join(' ').trim() || '—',
      firstName: t.firstName ?? '',
      lastName: t.lastName ?? '',
      mealLabel: t.mealPreference?.label,
      isPrimary: false,
    })),
  ]
  const mealCounts = (mealPreference?.counts ?? [])
    .filter((c) => c.count > 0)
    .map((c) => ({ label: c.label, count: c.count }))

  const paidNowRaw = row.paid_now
  const paidNowStored =
    typeof paidNowRaw === 'number' && Number.isFinite(paidNowRaw) && paidNowRaw > 0 ? paidNowRaw : undefined
  const paidAmount = isPendingCash ? null : resolvePaidAmount(totalPrice, status, paidNowStored, tourMeta)
  const remainingAtDoor = isPendingCash
    ? totalPrice
    : Math.max(0, totalPrice - Number(row.paid_now ?? 0))
  const hasDepositRemaining = isPaid && remainingAtDoor > 0

  const accessToken = typeof row.access_token === 'string' ? row.access_token.trim() : ''
  const currency = String(row.currency ?? 'TRY')
  const reference = (typeof row.reference === 'string' && row.reference.trim()) || row.id.slice(0, 8).toUpperCase()

  const ticketPath = accessToken
    ? withLocalePath(locale, `/bilet/${encodeURIComponent(row.id)}?token=${encodeURIComponent(accessToken)}`)
    : null
  const pdfPath = accessToken
    ? `/api/voucher/access?bookingId=${encodeURIComponent(row.id)}&token=${encodeURIComponent(accessToken)}&download=1`
    : null
  const qrUrl = accessToken
    ? `/api/qr?bookingId=${encodeURIComponent(row.id)}&token=${encodeURIComponent(accessToken)}`
    : null
  const icsUrl = accessToken
    ? `/api/booking/ics?bookingId=${encodeURIComponent(row.id)}&token=${encodeURIComponent(accessToken)}`
    : null

  const base = getSiteBaseUrl().replace(/\/$/, '')
  const manageUrl = withLocalePath(locale, `/rezervasyon/yonet?bookingId=${encodeURIComponent(row.id)}`)
  const homeUrl = withLocalePath(locale, '/')
  const menuUrl = withLocalePath(locale, '/menu')

  // /rezervasyon/yonet (ManageBookingClient) ile birebir aynı kural: NestPay üzerinden online ödenmiş olmalı.
  const paymentStatus = row.payment_status ? String(row.payment_status).trim() : ''
  const nestpayTransId = row.nestpay_trans_id ? String(row.nestpay_trans_id).trim() : ''
  const isOnlinePaid = paymentStatus === 'paid' && nestpayTransId.length > 0
  const refundWindowOpen = !isCancelled && !isFailed && computeRefundEligibility(dateRaw, displayTime).eligible
  const refundDeadlineLabel = refundWindowOpen ? resolveRefundDeadlineLabel(dateRaw, displayTime, locale) : null

  const googleCalendarUrl =
    !isCancelled && !isFailed && dateRaw
      ? buildGoogleCalendarUrl({
          tourTitle: row.tour_title ?? '',
          date: dateRaw,
          time: displayTime,
          durationHours: 2,
          pickup: meetingPoint !== '—' ? meetingPoint : undefined,
          referenceNumber: reference,
          bookingUrl: `${base}${manageUrl}`,
        })
      : null

  const support = supportContact()

  return {
    bookingId: row.id,
    locale,
    isYachtDeposit,
    status,
    isPaid,
    isPendingCash,
    isFailed,
    isCancelled,
    reference,
    tourId,
    classId: String(row.class_id ?? ''),
    firstClassLocas: firstClassLocasFromRow(row),
    refundStatus: row.refund_status ? String(row.refund_status).trim() : null,
    tourTitle: String(row.tour_title ?? '—'),
    tourPhotoUrl: tourHeroImageUrl(tourMeta) ?? null,
    dateFormatted: formatTicketDate(dateRaw, locale),
    weekday: weekdayLabel(dateRaw, locale),
    dateRaw,
    time: displayTime,
    boardingStartTime: timeMinutesBefore(displayTime, 30),
    latestBoardingTime: timeMinutesBefore(displayTime, 10),
    meetingPoint,
    mapLink,
    map: getMapPoint(tourMeta?.whereSection?.mapEmbedUrl, mapLink ?? null),
    className: String(row.class_name ?? ''),
    counts,
    totalPax,
    guestsLine: formatParticipantCountsLine(counts, locale),
    guests,
    mealCounts,
    totalPrice,
    paidAmount,
    remainingAtDoor,
    hasDepositRemaining,
    currency,
    paidAt: row.paid_at ? String(row.paid_at) : null,
    customerFirstName,
    customerEmail: String(row.customer_email ?? '').trim(),
    accessToken,
    qrUrl,
    ticketPath,
    pdfPath,
    manageUrl,
    homeUrl,
    menuUrl,
    isOnlinePaid,
    refundWindowOpen,
    refundDeadlineLabel,
    googleCalendarUrl,
    icsUrl,
    whatsappHref: await resolveWhatsappHref(reference),
    supportPhone: support.phone,
    supportEmail: support.email,
  }
}
