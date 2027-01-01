/**
 * POST /api/bookings — Web rezervasyonu oluşturur.
 */
import { NextResponse } from 'next/server'
import type { SiteLocale } from '@/lib/i18n/config'
import { rateLimitResponse } from '@/lib/rateLimit'
import { isDateBeforeEarliestBookable } from '@/lib/booking/bookingWindow'
import { parseBookingWebPayload } from '@/lib/bookingWebPayload'
import { generateBookingAccessToken } from '@/lib/bookingAccessToken'
import { client } from '@/lib/sanity'
import { tourForAvailabilityQuery } from '@/lib/queries'
import { computeBookingPrices } from '@/lib/booking/computeBookingPrices'
import { genderLabel } from '@/lib/bookingPassengerGender'
import { supabase } from '@/lib/supabase'
import { PRIVATE_TOUR_CLASS_ID, PRIVATE_TOUR_CLASS_NAME } from '@/lib/sanity/privateTour'
import { resolvePartnerBookingFields } from '@/lib/partner/partners'
import {
  resolveAdditionalTravelerMealPreferencesForBooking,
  resolveMealPreferenceForBooking,
} from '@/lib/bookingMealPreference'
import {
  BOOKING_STATUSES_COUNTING_TOWARD_CAPACITY,
  firstClassLocasFromRow,
  normalizeDateOnly,
  type SupabaseBookingRow,
} from '@/lib/bookingsSupabase'

const CURRENCY = 'TRY'
const TOTAL_FIRST_CLASS_LOCAS = 10
const LOCA_REGEX = /^L(10|[1-9])$/

/** Resolve tourId (Sanity _id or slug) to canonical Sanity _id. Supabase tarafında tek anahtar kullanılsın diye drafts. kaldırılıyor. */
async function resolveTourIdToSanityId(tourId: string): Promise<string> {
  const tour = await client.fetch<{ _id?: string } | null>(tourForAvailabilityQuery, { tourId })
  const raw = (tour?._id && String(tour._id).trim()) ? String(tour._id).trim() : tourId
  return raw.replace(/^drafts\./, '')
}

/** Ana yolcunun menü seçimi: { mealPreference: { key } } (tur menüsü açıkken zorunlu). */
function parseMealPreferenceKey(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined
  const mp = (body as Record<string, unknown>).mealPreference
  if (!mp || typeof mp !== 'object') return undefined
  const k = (mp as Record<string, unknown>).key
  return typeof k === 'string' ? k.trim().slice(0, 80) || undefined : undefined
}

/** Özel turda seçilen tekne: { privateBoatKey } (turun privateBoats[]._key değeri). */
function parsePrivateBoatKey(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null
  const k = (body as Record<string, unknown>).privateBoatKey
  return typeof k === 'string' ? k.trim().slice(0, 80) || null : null
}

const PRIVATE_BOAT_ERRORS: Record<SiteLocale, Record<'unknown' | 'capacity' | 'blocked', string>> = {
  tr: {
    unknown: 'Seçtiğiniz tekne bu turda artık sunulmuyor. Lütfen başka bir tekne seçin.',
    capacity: 'Seçtiğiniz tekne bu kadar misafir almıyor. Lütfen daha büyük bir tekne seçin.',
    blocked: 'Seçtiğiniz tekne bu tarihte müsait değil. Lütfen başka bir tekne ya da tarih seçin.',
  },
  en: {
    unknown: 'The boat you chose is no longer offered on this tour. Please choose another boat.',
    capacity: 'The boat you chose cannot take this many guests. Please choose a larger boat.',
    blocked: 'The boat you chose is not available on this date. Please choose another boat or date.',
  },
  de: {
    unknown: 'Die gewählte Yacht wird für diese Tour nicht mehr angeboten. Bitte wählen Sie eine andere Yacht.',
    capacity: 'Die gewählte Yacht ist für diese Gästezahl zu klein. Bitte wählen Sie eine größere Yacht.',
    blocked: 'Die gewählte Yacht ist an diesem Datum nicht verfügbar. Bitte wählen Sie eine andere Yacht oder ein anderes Datum.',
  },
  ru: {
    unknown: 'Выбранная яхта больше не предлагается для этого тура. Пожалуйста, выберите другую.',
    capacity: 'Выбранная яхта не вмещает столько гостей. Пожалуйста, выберите яхту побольше.',
    blocked: 'Выбранная яхта недоступна в эту дату. Пожалуйста, выберите другую яхту или дату.',
  },
}

function normalizeClassKey(classId: string): string {
  const k = classId.toLowerCase().trim()
  if (k === 'eco' || k.startsWith('eco')) return 'eco'
  if (k === 'premium' || k.startsWith('prem')) return 'premium'
  if (k === 'first' || k.startsWith('first')) return 'first'
  return k || 'eco'
}

function parseMissingColumnFromSupabaseError(message: string): string | null {
  const m = message.match(/Could not find the '([^']+)' column of 'bookings'/i)
  if (m?.[1]) return m[1]
  const m2 = message.match(/column\s+"([^"]+)"\s+of\s+relation\s+"bookings"\s+does not exist/i)
  return m2?.[1] ?? null
}

export async function POST(request: Request) {
  try {
    const limited = await rateLimitResponse(request, 'booking')
    if (limited) return limited

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON body' },
        { status: 400 }
      )
    }
    const parsedBody = parseBookingWebPayload(body)
    if (!parsedBody.ok) {
      return NextResponse.json({ error: `${parsedBody.error}.` }, { status: 400 })
    }
    const payload = parsedBody.payload
    const firestoreTourId = await resolveTourIdToSanityId(payload.tourId)
    // Menü (Balık / Tavuk …): tur menüsü açıksa her yolcu için zorunlu; Sanity'deki seçeneklerle doğrulanır.
    const mealResolve = await resolveMealPreferenceForBooking(firestoreTourId, parseMealPreferenceKey(body))
    if (!mealResolve.ok) {
      return NextResponse.json({ error: mealResolve.message }, { status: 400 })
    }
    const travelerMealResolve = await resolveAdditionalTravelerMealPreferencesForBooking(
      firestoreTourId,
      payload.additionalTravelers ?? []
    )
    if (!travelerMealResolve.ok) {
      return NextResponse.json({ error: travelerMealResolve.message }, { status: 400 })
    }
    const additionalTravelersStored = (payload.additionalTravelers ?? []).map((t, i) => ({
      firstName: t.firstName,
      lastName: t.lastName,
      ...(t.gender && { gender: t.gender }),
      ...(travelerMealResolve.stored[i] && { mealPreference: travelerMealResolve.stored[i] }),
    }))
    // Menü dökümü (mutfak / check-in sayımı): ana yolcu + diğer yolcular.
    const mealTally = new Map<string, { key: string; label: string; count: number }>()
    for (const m of [mealResolve.stored, ...travelerMealResolve.stored]) {
      if (!m) continue
      const cur = mealTally.get(m.key)
      if (cur) cur.count += 1
      else mealTally.set(m.key, { key: m.key, label: m.label, count: 1 })
    }
    const mealPreferenceStored = mealResolve.stored
      ? { ...mealResolve.stored, counts: [...mealTally.values()] }
      : undefined
    const {
      unitPrice,
      totalPrice,
      depositAmount,
      cashPaymentEnabled,
      extras,
      extrasTotal,
      singleClass,
      privateTour,
      privateBoat,
      privateBoatError,
    } = await computeBookingPrices(
      firestoreTourId,
      payload.date,
      payload.classId,
      payload.counts,
      payload.selectedExtraKeys ?? [],
      payload.extraNotes ?? {},
      payload.extraQuantities ?? {},
      parsePrivateBoatKey(body)
    )
    // Diğer yolcuların bilgisi yalnızca özel turda istenmez; sınıfı "private" gönderip atlatılamaz.
    if (!privateTour && payload.classId === PRIVATE_TOUR_CLASS_ID) {
      return NextResponse.json({ error: 'Eksik veya geçersiz alan: sınıf.' }, { status: 400 })
    }
    if (privateTour && privateBoatError) {
      return NextResponse.json({ error: PRIVATE_BOAT_ERRORS[payload.uiLocale ?? 'tr'][privateBoatError] }, { status: 400 })
    }
    // Tek fiyat turu: sınıf her zaman turun tek sınıfıdır (kayıt, e-posta, kapasite buna göre).
    if (singleClass) {
      payload.classId = singleClass.key
      payload.className = singleClass.label
      payload.firstClassLocas = undefined
    }
    // Özel tur: sınıf yok, grup fiyatı. Kayıt "Beklemede" bir rezervasyon talebidir
    // (kapasiteyi düşmez); listede sınıf alanından ayırt edilir.
    if (privateTour) {
      payload.classId = PRIVATE_TOUR_CLASS_ID
      // Seçilen tekne admin listesinde sınıf alanında görünsün: "Özel tur (grup) · Exclusive".
      payload.className = privateBoat ? `${PRIVATE_TOUR_CLASS_NAME} · ${privateBoat.name}` : PRIVATE_TOUR_CLASS_NAME
      payload.firstClassLocas = undefined
    }
    // Kalkış saati: istekte varsa onu kullan, yoksa turun quickFacts.startTime (voucher/bilet sayfasında gösterilir)
    let timeToSave: string | undefined = payload.time?.trim() || undefined
    if (!timeToSave) {
      const tourMeta = await client.fetch<{ startTime?: string } | null>(
        `*[_type == "tour" && (_id == $id || slug.current == $id)][0]{ "startTime": quickFacts.startTime }`,
        { id: firestoreTourId }
      )
      timeToSave = tourMeta?.startTime?.trim() || undefined
    }
    const dateNorm = normalizeDateOnly(payload.date)
    if (isDateBeforeEarliestBookable(dateNorm)) {
      return NextResponse.json(
        { error: 'Seçilen tarih için henüz rezervasyon alınmıyor.' },
        { status: 400 }
      )
    }
    const totalPax = payload.counts.adult + payload.counts.child + payload.counts.infant
    if (totalPax <= 0) {
      return NextResponse.json({ error: 'Kişi sayısı en az 1 olmalıdır.' }, { status: 400 })
    }
    if (normalizeClassKey(payload.classId) === 'first') {
      const requiredLocaCount = Math.ceil(totalPax / 2)
      const selectedLocas = Array.from(
        new Set(
          (payload.firstClassLocas ?? [])
            .map((x) => x.trim().toUpperCase())
            .filter((x) => LOCA_REGEX.test(x))
        )
      )
      if (selectedLocas.length !== requiredLocaCount) {
        return NextResponse.json(
          { error: `First Class için ${requiredLocaCount} adet loca seçmelisiniz.` },
          { status: 400 }
        )
      }
      if (selectedLocas.length > TOTAL_FIRST_CLASS_LOCAS) {
        return NextResponse.json(
          { error: `Maksimum ${TOTAL_FIRST_CLASS_LOCAS} loca seçilebilir.` },
          { status: 400 }
        )
      }
      const { data: firstClassRows, error: firstClassError } = await supabase
        .from('bookings')
        .select('id, first_class_locas, first_class_loca')
        .eq('date', dateNorm)
        .eq('class_id', 'first')
        .in('status', BOOKING_STATUSES_COUNTING_TOWARD_CAPACITY)
      if (firstClassError) {
        throw new Error(`Supabase first class availability query failed: ${firstClassError.message}`)
      }
      const reservedLocas = new Set<string>()
      for (const row of (firstClassRows ?? []) as SupabaseBookingRow[]) {
        const locas = firstClassLocasFromRow(row)
        for (const loca of locas) reservedLocas.add(loca)
      }
      const conflicts = selectedLocas.filter((loca) => reservedLocas.has(loca))
      if (conflicts.length > 0) {
        return NextResponse.json(
          { error: `Seçilen localar dolu: ${conflicts.join(', ')}` },
          { status: 409 }
        )
      }
      payload.firstClassLocas = selectedLocas
    }
    // Not alanı boşsa DB'ye yazma.
    const customer: Record<string, string> = {
      firstName: payload.customer.firstName,
      lastName: payload.customer.lastName,
      email: payload.customer.email,
      phone: payload.customer.phone ?? '',
    }
    if (payload.customer.note !== undefined && payload.customer.note !== '') {
      customer.note = payload.customer.note
    }
    const accessToken = generateBookingAccessToken()
    const partnerFields = await resolvePartnerBookingFields((body as { partnerRef?: unknown }).partnerRef)
    const insertPayload = {
      created_at: new Date().toISOString(),
      status: 'pending',
      tour_id: firestoreTourId,
      tour_title: payload.tourTitle,
      date: /^\d{4}-\d{2}-\d{2}$/.test(dateNorm) ? dateNorm : payload.date,
      ...(timeToSave && { time: timeToSave }),
      ...(payload.meetingPoint && { meeting_point: payload.meetingPoint }),
      class_id: payload.classId,
      class_name: payload.className,
      ...(payload.firstClassLocas && payload.firstClassLocas.length > 0 && { first_class_locas: payload.firstClassLocas }),
      ...(extras.length > 0 && { selected_extras: extras }),
      unit_price: unitPrice,
      total_price: totalPrice,
      ...(cashPaymentEnabled || privateTour
        ? { paid_now: 0 }
        : depositAmount > 0
          ? { paid_now: depositAmount }
          : {}),
      currency: CURRENCY,
      customer_first_name: customer.firstName,
      customer_last_name: customer.lastName,
      customer_email: customer.email,
      customer_phone: customer.phone,
      // Sütun yoksa (docs/supabase-whatsapp.sql çalıştırılmadıysa) aşağıdaki
      // eksik-sütun döngüsü bu alanı düşürüp kaydı yine oluşturur.
      whatsapp_opt_in: payload.customer.whatsappOptIn !== false,
      ...(customer.note ? { customer_note: customer.note } : {}),
      adult_count: payload.counts.adult,
      child_count: payload.counts.child,
      infant_count: payload.counts.infant,
      ...(additionalTravelersStored.length > 0 && {
        additional_travelers: additionalTravelersStored,
      }),
      ...(mealPreferenceStored && { meal_preference: mealPreferenceStored }),
      ...(payload.customer.gender && { customer_gender: payload.customer.gender }),
      ...(payload.infantGenders && payload.infantGenders.length > 0 && {
        infant_genders: payload.infantGenders,
      }),
      passenger_genders: {
        customer: payload.customer.gender,
        customerLabel: payload.customer.gender ? genderLabel(payload.customer.gender, payload.uiLocale ?? 'tr') : undefined,
        additional: additionalTravelersStored.map((t) => t.gender).filter(Boolean),
        infants: payload.infantGenders ?? [],
      },
      source: 'web',
      access_token: accessToken,
      ui_locale: payload.uiLocale ?? 'tr',
      ...partnerFields,
    }
    let mutableInsertPayload: Record<string, unknown> = { ...insertPayload }
    let insertedRow: { id: string } | null = null
    for (let attempt = 0; attempt < 7; attempt += 1) {
      const { data, error } = await supabase
        .from('bookings')
        .insert(mutableInsertPayload)
        .select('id')
        .single()
      if (!error && data?.id) {
        insertedRow = data
        break
      }
      if (error) {
        const missingColumn = parseMissingColumnFromSupabaseError(error.message)
        if (missingColumn && Object.prototype.hasOwnProperty.call(mutableInsertPayload, missingColumn)) {
          if (missingColumn === 'ui_locale') {
            console.error(
              '[bookings] ui_locale column missing on public.bookings — booking language is not stored; confirmation emails default to Turkish. Run: alter table public.bookings add column if not exists ui_locale text;'
            )
          }
          delete mutableInsertPayload[missingColumn]
          continue
        }
      }
      throw new Error(`Supabase booking insert failed: ${error?.message ?? 'No id returned'}`)
    }
    if (!insertedRow?.id) {
      throw new Error('Supabase booking insert failed: No id returned')
    }

    // Özel tur talebi: size bildirim + müşteriye "talebiniz alındı" e-postası; ödeme/bilet yok.
    if (privateTour) {
      try {
        const { sendPrivateTourRequestEmails } = await import('@/lib/email')
        await sendPrivateTourRequestEmails({
          bookingId: insertedRow.id,
          tourId: firestoreTourId,
          tourTitle: payload.tourTitle,
          date: /^\d{4}-\d{2}-\d{2}$/.test(dateNorm) ? dateNorm : payload.date,
          ...(timeToSave && { time: timeToSave }),
          counts: payload.counts,
          ...(privateBoat ? { boatName: privateBoat.name } : {}),
          groupPrice: totalPrice,
          currency: CURRENCY,
          customer: {
            firstName: customer.firstName,
            lastName: customer.lastName,
            email: customer.email,
            phone: customer.phone,
            ...(customer.note ? { note: customer.note } : {}),
          },
          siteLocale: payload.uiLocale ?? 'tr',
        })
      } catch (emailErr) {
        console.error('[bookings] Özel tur talebi e-postası gönderilemedi:', emailErr)
      }
      return NextResponse.json({
        bookingId: insertedRow.id,
        privateRequest: true,
        summary: {
          tourTitle: payload.tourTitle,
          date: payload.date,
          className: payload.className,
          totalPrice,
          currency: CURRENCY,
          status: 'pending',
          paidNow: 0,
          remainingAmount: totalPrice,
        },
      })
    }

    // Online kapora: e-posta ödeme sonrası. Nakit (kapıda): rezervasyon anında bildirim.
    if (cashPaymentEnabled) {
      try {
        const { sendBookingEmails } = await import('@/lib/email')
        await sendBookingEmails({
          bookingId: insertedRow.id,
          accessToken,
          tourId: firestoreTourId,
          tourTitle: payload.tourTitle,
          date: /^\d{4}-\d{2}-\d{2}$/.test(dateNorm) ? dateNorm : payload.date,
          ...(timeToSave && { time: timeToSave }),
          className: payload.className,
          ...(payload.firstClassLocas &&
            payload.firstClassLocas.length > 0 && { firstClassLocas: payload.firstClassLocas }),
          counts: payload.counts,
          totalPrice,
          currency: CURRENCY,
          paidNow: 0,
          customer: {
            firstName: customer.firstName,
            lastName: customer.lastName,
            email: customer.email,
            phone: customer.phone,
            ...(customer.note ? { note: customer.note } : {}),
          },
          ...(payload.meetingPoint && { pickup: payload.meetingPoint }),
          ...(mealPreferenceStored && { mealPreference: mealPreferenceStored }),
          siteLocale: payload.uiLocale ?? 'tr',
        })
      } catch (emailErr) {
        console.error('[bookings] Nakit rezervasyon e-postası gönderilemedi:', emailErr)
      }
      // Kapıda ödemeli rezervasyon: ödeme beklemeden WhatsApp onayı (bilet görselli).
      try {
        const { sendBookingConfirmationWhatsApp } = await import('@/lib/whatsapp/notifications')
        await sendBookingConfirmationWhatsApp(insertedRow.id, { allowPending: true })
      } catch (waErr) {
        console.error('[bookings] Nakit rezervasyon WhatsApp onayı gönderilemedi:', waErr)
      }
    }

    return NextResponse.json({
      bookingId: insertedRow.id,
      accessToken,
      cashPayment: cashPaymentEnabled,
      summary: {
        tourTitle: payload.tourTitle,
        date: payload.date,
        className: payload.className,
        totalPrice,
        currency: CURRENCY,
        status: 'pending',
        paidNow: cashPaymentEnabled ? 0 : depositAmount,
        remainingAmount: cashPaymentEnabled ? totalPrice : Math.max(0, totalPrice - depositAmount),
        cashPayment: cashPaymentEnabled,
      },
    })
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e))
    console.error('POST /api/bookings error:', err.message, err.stack)
    const isInfra =
      err.message.includes('Supabase') ||
      err.message.includes('credential') ||
      err.message.includes('private') ||
      err.message.includes('SUPABASE_')
    const message =
      process.env.NODE_ENV === 'development' ? err.message : isInfra ? 'Rezervasyon servisi yapılandırma hatası.' : 'Sunucu hatası. Lütfen tekrar deneyin.'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}
