import { generateBookingAccessToken } from '@/lib/bookingAccessToken'
import { normalizeAdditionalTravelersFromStorage } from '@/lib/bookingAdditionalTravelers'
import { computeDepositAmounts } from '@/lib/bookingDepositAmount'
import { sendBookingPaidEmails, sendYachtDepositPaidEmails } from '@/lib/email'
import { client, urlFor } from '@/lib/sanity'
import { tourImageAndPickupQuery } from '@/lib/queries'
import { getBaseUrl } from '@/lib/seo'
import { supabase } from '@/lib/supabase'
import type { SupabaseBookingRow } from '@/lib/bookingsSupabase'
import { isYachtDepositBooking } from '@/lib/yachtDepositBooking'
import { yachtDepositBookingLocale } from '@/lib/yachtDepositDefaults'
import { sendBookingConfirmationWhatsApp } from '@/lib/whatsapp/notifications'
import { willMailInvoice } from '@/lib/parasut/connection'
import { isAdminIssuedBooking } from '@/lib/paymentLinks/shared'

/**
 * Rezervasyon `paid` olduktan sonra: paid_now / access_token tamamlama ve müşteri + operasyon e-postaları.
 * Admin panel PATCH ile ödeme callback’i aynı yan etkileri paylaşır.
 */
export async function runBookingPaidEmailSideEffects(
  bookingId: string,
  data: SupabaseBookingRow,
  /** Kart ödemesiyse fatura da kesilir; panelden elle "ödendi" yapılan kayıtta kesilmez. */
  options: { cardPayment?: boolean } = {}
): Promise<void> {
  const invoiceFollows = options.cardPayment
    ? await willMailInvoice(isYachtDepositBooking(data) ? 'yacht' : 'tour')
    : false
  if (isYachtDepositBooking(data)) {
    const paidNow = Number(data.paid_now ?? data.total_price ?? 0)
    const locale = yachtDepositBookingLocale(
      typeof data.ui_locale === 'string' ? data.ui_locale : null
    )
    await sendYachtDepositPaidEmails({
      bookingId,
      amount: paidNow,
      currency: String(data.currency ?? 'TRY'),
      customer: {
        firstName: String(data.customer_first_name ?? ''),
        lastName: String(data.customer_last_name ?? ''),
        email: String(data.customer_email ?? ''),
        phone: String(data.customer_phone ?? ''),
        note: data.customer_note != null ? String(data.customer_note) : undefined,
      },
      charterDate: data.date != null ? String(data.date) : undefined,
      pageTitle: String(
        data.tour_title ??
          (locale === 'tr' ? 'Yat kiralama kapora' : 'Private yacht charter deposit')
      ),
      locale: locale === 'tr' ? 'tr' : 'en',
      invoiceFollows,
    })
    return
  }

  const customer = {
    firstName: String(data.customer_first_name ?? ''),
    lastName: String(data.customer_last_name ?? ''),
    email: String(data.customer_email ?? ''),
    phone: String(data.customer_phone ?? ''),
    note: data.customer_note != null ? String(data.customer_note) : undefined,
  }
  const counts = {
    adult: Number(data.adult_count ?? 0),
    child: Number(data.child_count ?? 0),
    infant: Number(data.infant_count ?? 0),
  }
  const tourId = String(data.tour_id ?? '')
  let tourImageUrl: string | undefined
  let pickup: string | undefined
  let startTime: string | undefined
  let paidNow: number = Number(data.total_price ?? 0)
  // Yöneticinin açtığı kayıtta (ödeme linki) tahsil edilecek tutar kayda yazılıdır ve karttan
  // çekilen tutar odur; turun kapora kuralından yeniden hesaplanırsa "ödenen" yanlış görünür.
  const storedPaidNow = Number(data.paid_now)
  const adminSetPaidNow =
    isAdminIssuedBooking(data) &&
    data.paid_now != null &&
    Number.isFinite(storedPaidNow) &&
    storedPaidNow > 0 &&
    storedPaidNow <= paidNow
      ? storedPaidNow
      : null
  if (adminSetPaidNow != null) paidNow = adminSetPaidNow
  if (tourId) {
    try {
      const tourMeta = await client.fetch<{
        mainImage?: { asset?: { _ref?: string } }
        quickFacts?: { meetingLocation?: string; startTime?: string }
        whereSection?: { meetingPointAddress?: string }
        deposit?: { enabled?: boolean; type?: string; value?: number }
      } | null>(tourImageAndPickupQuery, { tourId })
      if (tourMeta?.mainImage?.asset) {
        tourImageUrl = urlFor(tourMeta.mainImage.asset).width(600).height(240).url()
      }
      pickup =
        (data.meeting_point != null && String(data.meeting_point).trim()) ||
        tourMeta?.whereSection?.meetingPointAddress?.trim() ||
        tourMeta?.quickFacts?.meetingLocation?.trim() ||
        undefined
      startTime = tourMeta?.quickFacts?.startTime?.trim() || (data.time != null ? String(data.time) : undefined)
      const total = Number(data.total_price ?? 0)
      paidNow = adminSetPaidNow ?? computeDepositAmounts(total, tourMeta?.deposit).paidNow
    } catch {
      startTime = data.time != null ? String(data.time) : undefined
    }
  } else {
    startTime = data.time != null ? String(data.time) : undefined
  }
  const siteBaseUrl = getBaseUrl().replace(/\/$/, '')
  let accessToken =
    typeof data.access_token === 'string' && data.access_token.trim() ? data.access_token.trim() : undefined
  if (!accessToken) {
    accessToken = generateBookingAccessToken()
    const { error: accessTokenError } = await supabase
      .from('bookings')
      .update({ access_token: accessToken, paid_now: paidNow })
      .eq('id', bookingId)
    if (accessTokenError) throw new Error(`Supabase access token update failed: ${accessTokenError.message}`)
  } else {
    const { error: paidNowError } = await supabase.from('bookings').update({ paid_now: paidNow }).eq('id', bookingId)
    if (paidNowError) throw new Error(`Supabase paidNow update failed: ${paidNowError.message}`)
  }
  const rawMeal = (data.meal_preference ?? undefined) as { key?: unknown; label?: unknown } | undefined
  const mealPreference =
    rawMeal &&
    typeof rawMeal === 'object' &&
    typeof rawMeal.key === 'string' &&
    typeof rawMeal.label === 'string' &&
    rawMeal.key.trim() &&
    rawMeal.label.trim()
      ? { key: rawMeal.key.trim(), label: rawMeal.label.trim() }
      : undefined

  const additionalTravelers = normalizeAdditionalTravelersFromStorage(data.additional_travelers)

  await sendBookingPaidEmails({
    bookingId,
    accessToken,
    tourTitle: String(data.tour_title ?? ''),
    date: String(data.date ?? ''),
    time: startTime,
    status: 'paid',
    className: String(data.class_name ?? ''),
    firstClassLocas:
      Array.isArray(data.first_class_locas) && data.first_class_locas.length > 0
        ? data.first_class_locas.filter(
            (x: unknown) => typeof x === 'string' && /^L(10|[1-9])$/.test(String(x).trim())
          )
        : undefined,
    firstClassLoca:
      Array.isArray(data.first_class_locas) && data.first_class_locas.length > 0
        ? undefined
        : typeof data.first_class_loca === 'string' && /^L(10|[1-9])$/.test(data.first_class_loca.trim())
          ? data.first_class_loca.trim()
          : undefined,
    counts,
    totalPrice: Number(data.total_price ?? 0),
    currency: String(data.currency ?? 'TRY'),
    paidNow,
    customer,
    tourImageUrl,
    pickup,
    siteBaseUrl,
    invoiceFollows,
    ...(mealPreference && { mealPreference }),
    ...(additionalTravelers.length > 0 && { additionalTravelers }),
  })

  // WhatsApp onay mesajı (bilet görselli). Anahtarlar tanımlı değilse sessizce atlanır;
  // hata e-posta akışını etkilemesin diye ayrı yakalanır.
  try {
    const wa = await sendBookingConfirmationWhatsApp(bookingId)
    if (wa.result !== 'skipped' || wa.reason !== 'not_configured') {
      console.info('[whatsapp] confirmation', { bookingId, ...wa })
    }
  } catch (e) {
    console.error('[whatsapp] confirmation threw', { bookingId, message: e instanceof Error ? e.message : String(e) })
  }
}
