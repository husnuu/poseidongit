/**
 * Ödeme linki formu için tur bilgisi + liste fiyatı. Fiyat, sitedeki rezervasyon
 * akışıyla aynı fonksiyondan (computePricingForSelection) gelir; istemcinin
 * gönderdiği fiyat hiçbir zaman esas alınmaz.
 */
import { client } from '@/lib/sanity'
import { tourForBookingBySanityIdQuery } from '@/lib/sanity/bookingQueries'
import { computePricingForSelection, isFirstClassKey } from '@/lib/sanity/bookingPricing'
import { applySinglePriceMode, singlePriceClass } from '@/lib/sanity/singlePrice'
import { privateTourGroupPrice, PRIVATE_TOUR_CLASS_ID, PRIVATE_TOUR_CLASS_NAME } from '@/lib/sanity/privateTour'
import { privateBoatBlockReason, privateBoatOptions, type PrivateBoatBlockReason } from '@/lib/sanity/privateBoats'
import type { TourForBooking } from '@/lib/sanity/bookingTypes'
import type { DepositRule } from '@/lib/paymentLinks/shared'

export type PaymentLinkCounts = { adult: number; child: number; infant: number }

export type PaymentLinkQuote = {
  tourId: string
  tourTitle: string
  startTime: string | null
  /** classes: sınıf seçilir · single: tek fiyat · private: grup fiyatlı özel tur */
  kind: 'classes' | 'single' | 'private'
  /** Sitede kapıda nakit ödemeli tur (yalnızca bilgi; yönetici linki yine de çalışır). */
  cashOnSite: boolean
  classes: Array<{ key: string; label: string; firstClass: boolean }>
  boats: Array<{ key: string; name: string; price: number; capacity: number | null }>
  /** Rezervasyon kaydına yazılacak sınıf; seçim eksikse null. */
  resolvedClass: { id: string; name: string } | null
  firstClass: boolean
  lines: Array<{ label: string; unitPrice: number; count: number; subtotal: number }>
  /** Liste fiyatı (₺); tarih ya da sınıf eksikse 0. */
  listTotal: number
  depositRule: DepositRule | null
  mealOptions: Array<{ key: string; label: string }>
  boatError: 'unknown' | PrivateBoatBlockReason | null
}

export async function loadTourForPaymentLink(tourId: string): Promise<TourForBooking | null> {
  try {
    return await client.fetch<TourForBooking | null>(tourForBookingBySanityIdQuery, { id: tourId })
  } catch (e) {
    console.error('[payment-links] tur yüklenemedi', e)
    return null
  }
}

function depositRuleFor(tour: TourForBooking, isPrivate: boolean): DepositRule | null {
  const d = tour.deposit
  const value = Number(d?.value)
  if (d?.enabled && Number.isFinite(value) && value > 0) {
    return { type: d.type === 'fixed' ? 'fixed' : 'percentage', value }
  }
  // Kapora ayarı kapalı sınıflı turlarda site rezervasyon akışı %20 kapora alır
  // (bkz. computePricingForSelection); form varsayılanı siteyle aynı kalsın.
  if (!isPrivate && !tour.cashPaymentEnabled) return { type: 'percentage', value: 20 }
  return null
}

export function buildPaymentLinkQuote(
  fetched: TourForBooking,
  input: { date?: string | null; classId?: string | null; boatKey?: string | null; counts: PaymentLinkCounts }
): PaymentLinkQuote {
  const date = input.date?.slice(0, 10) || null
  const counts = input.counts
  const totalPax = counts.adult + counts.child + counts.infant
  const base = {
    tourId: String(fetched._id ?? ''),
    tourTitle: fetched.title ?? '',
    startTime: fetched.quickFacts?.startTime?.trim() || null,
    cashOnSite: Boolean(fetched.cashPaymentEnabled),
  }

  const groupPrice = privateTourGroupPrice(fetched)
  if (groupPrice !== null) {
    const boats = privateBoatOptions(fetched)
    const boatKey = input.boatKey?.trim() || null
    const boat = boatKey ? boats.find((b) => b.key === boatKey) ?? null : null
    const listTotal = boat?.price ?? groupPrice
    return {
      ...base,
      kind: 'private',
      classes: [],
      boats: boats.map((b) => ({ key: b.key, name: b.name, price: b.price, capacity: b.capacity })),
      resolvedClass: {
        id: PRIVATE_TOUR_CLASS_ID,
        name: boat ? `${PRIVATE_TOUR_CLASS_NAME} · ${boat.name}` : PRIVATE_TOUR_CLASS_NAME,
      },
      firstClass: false,
      lines: [{ label: boat ? boat.name : 'Grup fiyatı', unitPrice: listTotal, count: 1, subtotal: listTotal }],
      listTotal,
      depositRule: depositRuleFor(fetched, true),
      mealOptions: [],
      boatError: !boatKey ? null : !boat ? 'unknown' : privateBoatBlockReason(boat, date, totalPax),
    }
  }

  const single = singlePriceClass(fetched)
  const tour = applySinglePriceMode(fetched)
  const classes = (tour.ticketClasses ?? [])
    .filter((c) => c?.key)
    .map((c) => ({ key: c.key, label: c.label || c.key, firstClass: isFirstClassKey(tour, c.key) }))
  const classKey = single?.key ?? (input.classId?.trim() || null)
  const selected = classKey ? classes.find((c) => c.key === classKey) ?? null : null
  const summary =
    date && selected && totalPax > 0
      ? computePricingForSelection(tour, date, selected.key, {
          adult: counts.adult,
          child: counts.child,
          baby: counts.infant,
        })
      : null
  const meal = tour.mealMenu
  const mealOptions = meal?.enabled
    ? (meal.options ?? [])
        .filter((o) => o?.key?.trim() && o?.label?.trim())
        .map((o) => ({ key: String(o.key).trim(), label: String(o.label).trim() }))
    : []

  return {
    ...base,
    kind: single ? 'single' : 'classes',
    classes,
    boats: [],
    resolvedClass: selected ? { id: selected.key, name: selected.label } : null,
    firstClass: selected?.firstClass ?? false,
    lines: (summary?.unitPrices ?? []).map((u) => ({
      label: u.ageLabel,
      unitPrice: u.unitPrice,
      count: u.count,
      subtotal: u.subtotal,
    })),
    listTotal: summary?.total ?? 0,
    depositRule: depositRuleFor(tour, false),
    mealOptions,
    boatError: null,
  }
}
