import { client } from '@/lib/sanity'
import { tourForBookingBySanityIdQuery } from '@/lib/sanity/bookingQueries'
import { computePricingForSelection } from '@/lib/sanity/bookingPricing'
import { applySinglePriceMode, singlePriceClass } from '@/lib/sanity/singlePrice'
import { privateTourGroupPrice } from '@/lib/sanity/privateTour'
import { privateBoatBlockReason, privateBoatOptions, type PrivateBoatBlockReason } from '@/lib/sanity/privateBoats'
import type { TourForBooking, ExtraLineItem } from '@/lib/sanity/bookingTypes'

/** Sanity turu + tarih: sezon, özel gün sınıf/genel fiyatları (classPriceOverrides → priceOverrides) ile toplam. */
export async function computeBookingPrices(
  tourId: string,
  date: string,
  classId: string,
  counts: { adult: number; child: number; infant: number },
  selectedExtraKeys: string[],
  extraNotes: Record<string, string>,
  extraQuantities: Record<string, number>,
  /** Özel turda müşterinin seçtiği tekne (privateBoats[]._key). */
  privateBoatKey?: string | null
): Promise<{
  unitPrice: number
  totalPrice: number
  depositAmount: number
  cashPaymentEnabled: boolean
  extras: ExtraLineItem[]
  extrasTotal: number
  /** Tek fiyat turu: istemci ne gönderirse göndersin kullanılacak sınıf. */
  singleClass: { key: string; label: string } | null
  /** Özel tur: grup fiyatı, ödeme yok — kayıt yalnızca rezervasyon talebidir. */
  privateTour: boolean
  /** Özel turda seçilen tekne (fiyat bu teknenin fiyatıdır); tekne seçilmediyse null. */
  privateBoat: { key: string; name: string } | null
  /** Seçilen tekne turda yok, kişi sayısına yetmiyor ya da o gün kapalı. */
  privateBoatError: 'unknown' | PrivateBoatBlockReason | null
}> {
  try {
    const fetched = await client.fetch<TourForBooking | null>(tourForBookingBySanityIdQuery, {
      id: tourId,
    })

    const groupPrice = privateTourGroupPrice(fetched)
    if (groupPrice !== null) {
      const boatKey = privateBoatKey?.trim() || null
      const boat = boatKey ? privateBoatOptions(fetched).find((b) => b.key === boatKey) ?? null : null
      const privateBoatError = !boatKey
        ? null
        : !boat
          ? ('unknown' as const)
          : privateBoatBlockReason(boat, date, counts.adult + counts.child + counts.infant)
      const price = boat?.price ?? groupPrice
      return {
        unitPrice: price,
        totalPrice: price,
        depositAmount: 0,
        cashPaymentEnabled: false,
        extras: [],
        extrasTotal: 0,
        singleClass: null,
        privateTour: true,
        privateBoat: boat ? { key: boat.key, name: boat.name } : null,
        privateBoatError,
      }
    }
    const singleClass = singlePriceClass(fetched)
    const tour = applySinglePriceMode(fetched)
    const dateStr = date.slice(0, 10)
    const summary = computePricingForSelection(
      tour,
      dateStr,
      singleClass?.key ?? classId,
      { adult: counts.adult, child: counts.child, baby: counts.infant },
      selectedExtraKeys,
      extraNotes,
      extraQuantities
    )
    const totalPax = counts.adult + counts.child + counts.infant
    const cashPaymentEnabled = Boolean(tour?.cashPaymentEnabled)
    if (!summary || totalPax <= 0) {
      return { unitPrice: 0, totalPrice: 0, depositAmount: 0, cashPaymentEnabled, extras: [], extrasTotal: 0, singleClass, privateTour: false, privateBoat: null, privateBoatError: null }
    }
    const unitPrice = Math.round(summary.total / totalPax)
    return {
      unitPrice,
      totalPrice: summary.total,
      depositAmount: cashPaymentEnabled
        ? 0
        : Math.max(0, Math.min(summary.total, summary.depositAmount)),
      cashPaymentEnabled,
      extras: summary.extras,
      extrasTotal: summary.extrasTotal,
      singleClass,
      privateTour: false,
      privateBoat: null,
      privateBoatError: null,
    }
  } catch {
    return { unitPrice: 0, totalPrice: 0, depositAmount: 0, cashPaymentEnabled: false, extras: [], extrasTotal: 0, singleClass: null, privateTour: false, privateBoat: null, privateBoatError: null }
  }
}
