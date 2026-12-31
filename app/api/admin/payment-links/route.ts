/**
 * POST /api/admin/payment-links — yönetici tur, tarih, sınıf, kişi sayısı ve müşteri
 * adını girer; `pending` durumunda bir rezervasyon açılır ve müşteriye gönderilecek
 * ödeme linki döner. Müşteri ödeyince mevcut NestPay akışı kaydı "ödendi" yapar,
 * bilet gider. Ödeme yapılana kadar kayıt kontenjan tutmaz.
 *
 * Liste fiyatı sunucuda hesaplanır; yönetici toplamı ve şimdi alınacak tutarı
 * (kapora / tamamı / başka tutar) değiştirebilir.
 */
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { authorizeAdmin } from '@/lib/adminAuthServer'
import { supabase } from '@/lib/supabase'
import { computeBookableCapacityForDate } from '@/lib/availabilityCapacity'
import {
  BOOKING_STATUSES_COUNTING_TOWARD_CAPACITY,
  firstClassLocasFromRow,
  paxCountFromRow,
  type SupabaseBookingRow,
} from '@/lib/bookingsSupabase'
import { generateBookingAccessToken } from '@/lib/bookingAccessToken'
import { resolveMealPreferenceCountsForBooking } from '@/lib/bookingMealPreference'
import { sanitizeAdminNote, sanitizePersonName, sanitizePhoneDisplay } from '@/lib/inputSanitize'
import { insertBookingWithColumnFallback } from '@/lib/supabaseInsertRetry'
import { todayStrIstanbul } from '@/lib/istanbulTime'
import { buildPaymentLinkQuote, loadTourForPaymentLink } from '@/lib/paymentLinks/quote'
import { buildPaymentLinkShare } from '@/lib/paymentLinks/server'
import { PAYMENT_LINK_LOCALES, resolveCollectAmount } from '@/lib/paymentLinks/shared'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const CURRENCY = 'TRY'
const MANUAL_SOURCES = ['whatsapp', 'phone', 'office', 'physical', 'agency', 'other'] as const
const LOCA_REGEX = /^L(10|[1-9])$/

const pax = z.coerce.number().int().min(0).max(500)

const bodySchema = z.object({
  tourId: z.string().trim().min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Tarih seçin' }),
  classId: z.string().trim().max(100).optional(),
  boatKey: z.string().trim().max(100).optional(),
  counts: z
    .object({ adult: pax, child: pax, infant: pax })
    .refine((c) => c.adult + c.child + c.infant >= 1, { message: 'En az 1 kişi girin' }),
  customer: z.object({
    firstName: z.string().max(200).transform((s) => sanitizePersonName(s, 80)).refine(Boolean, { message: 'Müşteri adını girin' }),
    lastName: z.string().max(200).transform((s) => sanitizePersonName(s, 80)).refine(Boolean, { message: 'Müşteri soyadını girin' }),
    phone: z.string().max(100).optional().transform((s) => (s ? sanitizePhoneDisplay(s, 48) : '')),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254)
      .optional()
      .refine((s) => !s || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s), { message: 'E-posta adresi geçersiz' }),
  }),
  /** Boşsa liste fiyatı kullanılır. */
  totalPrice: z.coerce.number().positive().max(10_000_000).optional(),
  collect: z.object({
    mode: z.enum(['deposit', 'full', 'custom']),
    amount: z.coerce.number().positive().max(10_000_000).optional(),
  }),
  locale: z.enum(PAYMENT_LINK_LOCALES).default('tr'),
  manualSource: z.enum(MANUAL_SOURCES).default('whatsapp'),
  note: z.string().max(4000).optional().transform((s) => (s ? sanitizeAdminNote(s, 4000) : '')),
  firstClassLocas: z.array(z.string().max(8)).max(10).optional(),
  mealCounts: z.record(z.string().max(100), z.coerce.number().int().min(0).max(500)).optional(),
  /** Kontenjan / tekne uyarısına rağmen oluştur. */
  force: z.boolean().optional(),
})

function classCapacityKey(classId: string): string {
  const k = classId.toLowerCase().trim()
  if (k.startsWith('prem')) return 'premium'
  if (k.startsWith('first')) return 'first'
  return 'eco'
}

function bookingReference(): string {
  const t = Date.now().toString(36).toUpperCase()
  const r = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `MB-${t}-${r}`
}

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Tamamı küçük harfle yazılmış adı ("ayşe nur") baş harfleri büyük hale getirir; içinde
 * büyük harf olan yazıma ("McDonald", "DEMİR") dokunmaz. Türkçe kayıtta i → İ kuralı uygulanır.
 */
function tidyName(name: string, locale: string): string {
  const tag = locale === 'tr' ? 'tr-TR' : 'en-US'
  if (name !== name.toLocaleLowerCase(tag)) return name
  return name.replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase(tag))
}

export async function POST(request: Request) {
  try {
    if (!(await authorizeAdmin(request))) {
      return NextResponse.json({ error: 'Yetkisiz erişim' }, { status: 401 })
    }
    const parsed = bodySchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz istek' }, { status: 400 })
    }
    const input = parsed.data
    const { date, counts } = input
    const customer = {
      ...input.customer,
      firstName: tidyName(input.customer.firstName, input.locale),
      lastName: tidyName(input.customer.lastName, input.locale),
    }
    const totalPax = counts.adult + counts.child + counts.infant

    if (date < todayStrIstanbul()) {
      return NextResponse.json({ error: 'Geçmiş bir tarih için ödeme linki oluşturulamaz.' }, { status: 400 })
    }

    const tour = await loadTourForPaymentLink(input.tourId)
    if (!tour?._id) return NextResponse.json({ error: 'Tur bulunamadı' }, { status: 404 })
    const quote = buildPaymentLinkQuote(tour, { date, classId: input.classId, boatKey: input.boatKey, counts })
    if (!quote.resolvedClass) return NextResponse.json({ error: 'Bilet sınıfı seçin.' }, { status: 400 })
    if (quote.boatError === 'unknown') {
      return NextResponse.json({ error: 'Seçilen tekne bu turda yok. Tekneyi yeniden seçin.' }, { status: 400 })
    }

    const totalPrice = round2(input.totalPrice ?? quote.listTotal)
    if (!(totalPrice > 0)) {
      return NextResponse.json(
        { error: 'Bu seçim için liste fiyatı hesaplanamadı. Toplam tutarı elle girin.' },
        { status: 400 }
      )
    }
    const collect = resolveCollectAmount(totalPrice, input.collect.mode, input.collect.amount, quote.depositRule)
    if (!collect.ok) return NextResponse.json({ error: collect.error }, { status: 400 })
    const amountDue = collect.amount

    // First Class: loca sayısı ve seçilen locaların boş olması zorunlu (ödeme yapılana kadar
    // loca ayrılmaz; aynı loca için ikinci bir link verilmemesi yöneticinin takibindedir).
    let firstClassLocas: string[] | undefined
    if (quote.firstClass) {
      const required = Math.ceil(totalPax / 2)
      const chosen = [...new Set((input.firstClassLocas ?? []).map((x) => x.trim().toUpperCase()))].filter((x) =>
        LOCA_REGEX.test(x)
      )
      if (chosen.length !== required) {
        return NextResponse.json(
          { error: `First Class için ${required} loca seçin (${totalPax} kişi).` },
          { status: 400 }
        )
      }
      const { data: locaRows, error: locaError } = await supabase
        .from('bookings')
        .select('id,first_class_locas,first_class_loca')
        .eq('date', date)
        .eq('class_id', 'first')
        .in('status', BOOKING_STATUSES_COUNTING_TOWARD_CAPACITY)
      if (locaError) throw new Error(`loca sorgusu: ${locaError.message}`)
      const reserved = new Set(((locaRows ?? []) as SupabaseBookingRow[]).flatMap((r) => firstClassLocasFromRow(r)))
      const taken = chosen.filter((x) => reserved.has(x))
      if (taken.length > 0) {
        return NextResponse.json({ error: `${taken.join(', ')} bu tarihte dolu. Başka loca seçin.` }, { status: 409 })
      }
      firstClassLocas = chosen
    }

    if (!input.force) {
      if (quote.boatError) {
        return NextResponse.json(
          {
            error: 'needs_confirmation',
            message:
              quote.boatError === 'capacity'
                ? 'Seçilen tekne bu kişi sayısını almıyor.'
                : 'Seçilen tekne bu tarihte kapalı görünüyor.',
          },
          { status: 409 }
        )
      }
      // Kontenjanı Sanity'de tanımlı olmayan turda (ör. dalış) sayı tutulmaz; uyarı da verilmez.
      const capacityTracked =
        tour.baseCapacity != null ||
        (tour.availabilityOverrides ?? []).some((o) => String(o?.date ?? '').slice(0, 10) === date)
      if (quote.kind !== 'private' && !quote.firstClass && capacityTracked) {
        const key = classCapacityKey(quote.resolvedClass.id)
        const capacity = computeBookableCapacityForDate(tour, date)[key] ?? 0
        const { data: rows, error: rowsError } = await supabase
          .from('bookings')
          .select('id, class_id, adult_count, child_count, infant_count')
          .eq('tour_id', tour._id)
          .eq('date', date)
          .in('status', BOOKING_STATUSES_COUNTING_TOWARD_CAPACITY)
        if (rowsError) throw new Error(`kapasite sorgusu: ${rowsError.message}`)
        const booked = ((rows ?? []) as SupabaseBookingRow[])
          .filter((r) => classCapacityKey(String(r.class_id ?? '')) === key)
          .reduce((sum, r) => sum + paxCountFromRow(r), 0)
        const remaining = Math.max(0, capacity - booked)
        if (totalPax > remaining) {
          return NextResponse.json(
            {
              error: 'needs_confirmation',
              message: `Bu tarihte ${quote.resolvedClass.name} için kalan yer ${remaining} kişi, link ise ${totalPax} kişilik.`,
            },
            { status: 409 }
          )
        }
      }
    }

    let mealPreference: Record<string, unknown> | undefined
    const mealCounts = Object.fromEntries(Object.entries(input.mealCounts ?? {}).filter(([, n]) => n > 0))
    if (Object.keys(mealCounts).length > 0) {
      const meal = await resolveMealPreferenceCountsForBooking(tour._id, mealCounts, totalPax, counts.adult + counts.child)
      if (!meal.ok) return NextResponse.json({ error: meal.message }, { status: 400 })
      if (meal.primary) mealPreference = { ...meal.primary, counts: meal.stored }
    }

    const accessToken = generateBookingAccessToken()
    const reference = bookingReference()
    const { id: bookingId } = await insertBookingWithColumnFallback(
      async (payload) => {
        const { data, error } = await supabase.from('bookings').insert(payload).select('id').single()
        return { data, error }
      },
      {
        created_at: new Date().toISOString(),
        status: 'pending',
        tour_id: tour._id,
        tour_title: quote.tourTitle,
        date,
        ...(quote.startTime && { time: quote.startTime }),
        class_id: quote.resolvedClass.id,
        class_name: quote.resolvedClass.name,
        unit_price: quote.kind === 'private' ? totalPrice : Math.round(totalPrice / totalPax),
        total_price: totalPrice,
        // Linkten çekilecek tutar; ödeme sonrası "ödenen" olarak bu değer kalır.
        paid_now: amountDue,
        currency: CURRENCY,
        customer_first_name: customer.firstName,
        customer_last_name: customer.lastName,
        customer_email: customer.email ?? '',
        customer_phone: customer.phone,
        adult_count: counts.adult,
        child_count: counts.child,
        infant_count: counts.infant,
        source: 'manual',
        manual_source: input.manualSource,
        created_by_admin: true,
        admin_note: input.note ? `Ödeme linki ile oluşturuldu · ${input.note}` : 'Ödeme linki ile oluşturuldu',
        reference,
        access_token: accessToken,
        ui_locale: input.locale,
        ...(firstClassLocas && { first_class_locas: firstClassLocas }),
        ...(mealPreference && { meal_preference: mealPreference }),
      }
    )

    const share = buildPaymentLinkShare({
      bookingId,
      accessToken,
      locale: input.locale,
      firstName: customer.firstName,
      tourTitle: quote.tourTitle,
      date,
      time: quote.startTime ?? null,
      className: quote.resolvedClass.name,
      counts,
      totalPrice,
      amountDue,
      currency: CURRENCY,
      phone: customer.phone,
      email: customer.email,
    })

    return NextResponse.json({
      ok: true,
      bookingId,
      reference,
      share,
      summary: {
        customerName: `${customer.firstName} ${customer.lastName}`.trim(),
        tourTitle: quote.tourTitle,
        date,
        time: quote.startTime,
        className: quote.resolvedClass.name,
        counts,
        ...(firstClassLocas && { firstClassLocas }),
      },
    })
  } catch (e) {
    console.error('POST /api/admin/payment-links', e)
    return NextResponse.json({ error: 'Ödeme linki oluşturulamadı. Lütfen tekrar deneyin.' }, { status: 500 })
  }
}
