/**
 * Ödeme linki — sunucu tarafı: var olan bir rezervasyon için linki hazırlar
 * (erişim tokenı, tahsil edilecek tutar) ve müşteriye gönderilecek mesajı üretir.
 */
import { supabase } from '@/lib/supabase'
import { client } from '@/lib/sanity'
import { generateBookingAccessToken } from '@/lib/bookingAccessToken'
import { paymentLinkUrlForLocale } from '@/lib/siteUrls'
import { normalizeBookingFlowLocale } from '@/lib/i18n/bookingFlowLocale'
import { normalizeWhatsAppPhone } from '@/lib/whatsapp/phone'
import { todayStrIstanbul } from '@/lib/istanbulTime'
import { PRIVATE_TOUR_CLASS_ID } from '@/lib/sanity/privateTour'
import { isAdminIssuedBooking } from '@/lib/paymentLinks/shared'
import { buildPaymentLinkMessage } from '@/lib/paymentLinks/message'
import type { SiteLocale } from '@/lib/i18n/config'
import type { SupabaseBookingRow } from '@/lib/bookingsSupabase'

export type PaymentLinkShare = {
  url: string
  message: string
  /** Müşterinin numarasına (yoksa numarasız) hazır mesajla WhatsApp bağlantısı. */
  whatsappUrl: string
  hasPhone: boolean
  email: string | null
  totalPrice: number
  amountDue: number
  remaining: number
  locale: SiteLocale
}

export function buildPaymentLinkShare(input: {
  bookingId: string
  accessToken: string
  locale: SiteLocale
  firstName: string
  tourTitle: string
  date: string
  time?: string | null
  className?: string | null
  counts?: { adult: number; child: number; infant: number } | null
  totalPrice: number
  amountDue: number
  currency?: string
  phone?: string | null
  email?: string | null
}): PaymentLinkShare {
  const url = paymentLinkUrlForLocale(input.bookingId, input.accessToken, input.locale)
  const message = buildPaymentLinkMessage({
    locale: input.locale,
    firstName: input.firstName,
    tourTitle: input.tourTitle,
    date: input.date,
    time: input.time,
    className: input.className,
    counts: input.counts,
    url,
    amountDue: input.amountDue,
    totalPrice: input.totalPrice,
    currency: input.currency,
  })
  const phone = normalizeWhatsAppPhone(input.phone)
  return {
    url,
    message,
    whatsappUrl: `https://wa.me/${phone ?? ''}?text=${encodeURIComponent(message)}`,
    hasPhone: !!phone,
    email: input.email?.trim() || null,
    totalPrice: input.totalPrice,
    amountDue: input.amountDue,
    remaining: Math.max(0, Math.round((input.totalPrice - input.amountDue) * 100) / 100),
    locale: input.locale,
  }
}

function validPaidNow(raw: unknown, total: number): number | null {
  const n = Number(raw)
  return raw != null && Number.isFinite(n) && n > 0 && n <= total ? n : null
}

export type PreparedPaymentLink =
  | { ok: true; row: SupabaseBookingRow; accessToken: string; share: PaymentLinkShare }
  | { ok: false; status: number; error: string }

/**
 * Ödeme bekleyen (ya da kart denemesi başarısız olmuş) bir rezervasyonun linkini hazırlar.
 * Yöneticinin açtığı kayıtta tahsil edilecek tutar yazılı değilse toplam tutar yazılır;
 * böylece linkten çekilen tutar ile ödeme sonrası kayda geçen tutar aynı olur.
 */
export async function preparePaymentLinkForBooking(bookingId: string): Promise<PreparedPaymentLink> {
  const { data, error } = await supabase.from('bookings').select('*').eq('id', bookingId).maybeSingle()
  if (error || !data) return { ok: false, status: 404, error: 'Rezervasyon bulunamadı' }
  const row = data as SupabaseBookingRow

  const status = String(row.status ?? '').trim().toLowerCase()
  if (status !== 'pending' && status !== 'failed') {
    return { ok: false, status: 409, error: 'Bu rezervasyon ödeme bekliyor durumunda değil' }
  }
  const totalPrice = Number(row.total_price ?? 0)
  if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
    return { ok: false, status: 400, error: 'Rezervasyonda geçerli bir tutar yok' }
  }
  const date = String(row.date ?? '').slice(0, 10)
  if (date && date < todayStrIstanbul()) {
    return { ok: false, status: 409, error: 'Tur tarihi geçmiş; bu kayıt için ödeme linki gönderilemez' }
  }

  const adminIssued = isAdminIssuedBooking(row)
  if (!adminIssued) {
    // Siteden gelen kayıtlarda /api/payment/start ile aynı kurallar: özel tur talebi ve
    // kapıda ödemeli tur online ödenmez — müşteriye çalışmayan bir link gitmesin.
    if (row.class_id === PRIVATE_TOUR_CLASS_ID) {
      return {
        ok: false,
        status: 409,
        error: 'Bu kayıt siteden gelen bir özel tur talebi; online ödeme kapalı. Tutarı belirleyip "Ödeme linki" formundan yeni bir link oluşturun.',
      }
    }
    const tourId = typeof row.tour_id === 'string' ? row.tour_id.trim() : ''
    if (tourId) {
      try {
        const tour = await client.fetch<{ cashPaymentEnabled?: boolean } | null>(
          `*[_type == "tour" && (_id == $id || slug.current == $id)][0]{ cashPaymentEnabled }`,
          { id: tourId }
        )
        if (tour?.cashPaymentEnabled) {
          return {
            ok: false,
            status: 409,
            error: 'Bu tur sitede kapıda ödemeli; online ödeme için "Ödeme linki" formundan yeni bir link oluşturun.',
          }
        }
      } catch {
        // Sanity okunamazsa link yine hazırlanır; ödeme adımı aynı kontrolü tekrar yapar.
      }
    }
  }

  const updates: Record<string, unknown> = {}
  let accessToken = typeof row.access_token === 'string' ? row.access_token.trim() : ''
  if (!accessToken) {
    accessToken = generateBookingAccessToken()
    updates.access_token = accessToken
  }
  let paidNow = validPaidNow(row.paid_now, totalPrice)
  if (adminIssued && paidNow == null) {
    paidNow = totalPrice
    updates.paid_now = totalPrice
  }
  if (Object.keys(updates).length > 0) {
    const { error: updateError } = await supabase.from('bookings').update(updates).eq('id', bookingId)
    if (updateError) return { ok: false, status: 500, error: 'Ödeme linki hazırlanamadı' }
  }
  const amountDue = paidNow != null ? Math.min(totalPrice, paidNow) : totalPrice

  const locale = normalizeBookingFlowLocale(row.ui_locale)
  return {
    ok: true,
    row,
    accessToken,
    share: buildPaymentLinkShare({
      bookingId,
      accessToken,
      locale,
      firstName: String(row.customer_first_name ?? ''),
      tourTitle: String(row.tour_title ?? ''),
      date,
      time: typeof row.time === 'string' ? row.time : null,
      className: row.class_name ?? null,
      counts: {
        adult: Math.max(0, Number(row.adult_count ?? 0) || 0),
        child: Math.max(0, Number(row.child_count ?? 0) || 0),
        infant: Math.max(0, Number(row.infant_count ?? 0) || 0),
      },
      totalPrice,
      amountDue,
      currency: String(row.currency ?? 'TRY') || 'TRY',
      phone: row.customer_phone,
      email: row.customer_email,
    }),
  }
}
