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
import type { SiteLocale } from '@/lib/i18n/config'
import type { SupabaseBookingRow } from '@/lib/bookingsSupabase'

const LOCALE_TAG: Record<SiteLocale, string> = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }

/** "2027-07-05" → "5 Temmuz 2027" (müşterinin dilinde; gün kayması olmasın diye UTC). */
function longDate(dateStr: string, locale: SiteLocale): string {
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString(LOCALE_TAG[locale], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

function money(amount: number, locale: SiteLocale): string {
  const opts = { minimumFractionDigits: 0, maximumFractionDigits: 2 }
  if (locale === 'en') return `₺${amount.toLocaleString('en-US', opts)}`
  const tag = locale === 'de' ? 'de-DE' : locale === 'ru' ? 'ru-RU' : 'tr-TR'
  return `${amount.toLocaleString(tag, opts)} ₺`
}

/** Müşteriye WhatsApp / mesajla gönderilecek metin (müşterinin dilinde). */
export function buildPaymentLinkMessage(input: {
  locale: SiteLocale
  firstName: string
  tourTitle: string
  date: string
  url: string
  amountDue: number
  totalPrice: number
}): string {
  const { locale, url } = input
  const name = input.firstName.trim()
  const date = input.date ? longDate(input.date, locale) : ''
  const what = [input.tourTitle.replace(/\s+/g, ' ').trim(), date].filter(Boolean).join(', ')
  const due = money(input.amountDue, locale)
  const remaining = Math.round((input.totalPrice - input.amountDue) * 100) / 100
  const rest = remaining > 0 ? money(remaining, locale) : null

  if (locale === 'en') {
    return [
      name ? `Hello ${name},` : 'Hello,',
      `Here is the payment link for your booking (${what}):`,
      url,
      '',
      `Amount to pay: ${due}${rest ? ` (the remaining ${rest} is paid on the day of the tour)` : ''}`,
      'Your ticket is issued as soon as the payment is completed.',
    ].join('\n')
  }
  if (locale === 'de') {
    return [
      name ? `Hallo ${name},` : 'Hallo,',
      `hier ist der Zahlungslink für Ihre Buchung (${what}):`,
      url,
      '',
      `Zu zahlender Betrag: ${due}${rest ? ` (der Restbetrag von ${rest} wird am Tourtag bezahlt)` : ''}`,
      'Ihr Ticket wird direkt nach der Zahlung ausgestellt.',
    ].join('\n')
  }
  if (locale === 'ru') {
    return [
      name ? `Здравствуйте, ${name}!` : 'Здравствуйте!',
      `Ссылка для оплаты вашего бронирования (${what}):`,
      url,
      '',
      `Сумма к оплате: ${due}${rest ? ` (остаток ${rest} оплачивается в день тура)` : ''}`,
      'Билет будет оформлен сразу после оплаты.',
    ].join('\n')
  }
  return [
    name ? `Merhaba ${name},` : 'Merhaba,',
    `Rezervasyonunuz (${what}) için ödeme bağlantınız:`,
    url,
    '',
    `Ödenecek tutar: ${due}${rest ? ` (kalan ${rest} tur günü alınır)` : ''}`,
    'Ödeme tamamlanınca biletiniz hazır olur.',
  ].join('\n')
}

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
  totalPrice: number
  amountDue: number
  phone?: string | null
  email?: string | null
}): PaymentLinkShare {
  const url = paymentLinkUrlForLocale(input.bookingId, input.accessToken, input.locale)
  const message = buildPaymentLinkMessage({ ...input, url })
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
      totalPrice,
      amountDue,
      phone: row.customer_phone,
      email: row.customer_email,
    }),
  }
}
