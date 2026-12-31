import type { PrivateBoatRaw } from '@/lib/sanity/privateBoats'
/**
 * Types for the booking wizard. Aligned with Sanity tour schema
 * (ticketClasses, seasonRules, deposit, bookingRules, availability, baseCapacity, availabilityOverrides).
 */

export interface PriceByAge {
  ageKey: string
  ageLabel: string
  minAge?: number
  maxAge?: number
  price: number
}

/** Bir bilet sınıfı için tarih aralığı başına özel yaş fiyatları (Sanity `dateRangePrices`). */
export interface ClassDateRangePrice {
  label?: string
  start: string
  end: string
  pricesByAge?: PriceByAge[]
}

export interface TicketClassForBooking {
  key: string
  label: string
  description?: string
  badge?: string
  classImage?: {
    asset?: { _ref?: string; _type?: string }
    url?: string
    metadata?: { lqip?: string; dimensions?: { width: number; height: number } }
  }
  bullets?: string[]
  pricesByAge?: PriceByAge[]
  /** Tarih aralığına göre sınıf fiyatı; çakışmada listenin ilk eşleşen aralığı geçerli. */
  dateRangePrices?: ClassDateRangePrice[]
}

/** Sezon kuralında bir sınıf için yaş bazlı ₺ farkı (taban fiyata eklenir). */
export interface SeasonClassAdjustment {
  classKey: string
  adultAdjustment?: number | null
  childAdjustment?: number | null
  infantAdjustment?: number | null
}

export interface SeasonRule {
  name: string
  start: string // YYYY-MM-DD
  end: string
  /** @deprecated Sınıf satırı yoksa geriye dönük çarpan; yeni kayıtlarda classAdjustments kullanın. */
  multiplier?: number | null
  classAdjustments?: SeasonClassAdjustment[] | null
}

export interface DepositConfig {
  enabled: boolean
  type?: 'percentage' | 'fixed'
  value?: number
}

export interface BookingRules {
  show?: boolean
  title?: string
  bullets?: string[]
}

export interface BaseCapacity {
  ecoCapacity?: number
  premiumCapacity?: number
  firstCapacity?: number
}

export interface AvailabilityOverride {
  date: string
  eco: number
  premium: number
  first: number
  note?: string
}

export interface DateRange {
  start: string
  end: string
  available: boolean
}

export interface ClassAvailabilityItem {
  classKey: string
  status: 'open' | 'full' | 'closed'
}

/** Özel günde tek bir sınıf (eco / premium / first) için yaş bazlı fiyatlar. */
export interface ClassPriceOverride {
  classKey: string
  adultPrice?: number
  childPrice?: number
  infantPrice?: number
}

export interface SpecificDate {
  date: string
  enabled?: boolean
  defaultAvailable?: boolean
  available?: boolean
  /** Tüm sınıflar için varsayılan özel fiyat; sınıf satırında o yaş boşsa kullanılır. */
  priceOverrides?: {
    adultPrice?: number
    childPrice?: number
    infantPrice?: number
  }
  /** Sınıf bazlı özel fiyat; dolu alan priceOverrides ve normal fiyatın önüne geçer. */
  classPriceOverrides?: ClassPriceOverride[]
  classAvailability?: ClassAvailabilityItem[]
}

export interface AvailabilityConfig {
  enabled?: boolean
  defaultAvailable?: boolean
  dateRanges?: DateRange[]
  specificDates?: SpecificDate[]
}

export interface TourImageForBooking {
  asset?: { _ref?: string; _type?: string }
  url?: string
  alt?: string
  metadata?: { lqip?: string; dimensions?: { width: number; height: number } }
}

export interface PickupPoint {
  name?: string
  address?: string
  description?: string
  isDefault?: boolean
}

export interface MealMenuOption {
  key?: string
  label?: string
  description?: string
}

export interface MealMenuForBooking {
  enabled?: boolean
  sectionTitle?: string
  description?: string
  options?: MealMenuOption[]
}

export interface TourHighlightForBooking {
  icon?: string
  title: string
  description?: string
}

export interface TourFoodMenuItemForBooking {
  title?: string
  excerpt?: string
  priceLabel?: string
  metaLine1?: string
  metaLine2?: string
  image?: TourImageForBooking
}

export interface TourFoodMenuForBooking {
  enabled?: boolean
  sectionTitle?: string
  intro?: string
  items?: TourFoodMenuItemForBooking[]
}

export interface ExtraForBooking {
  key: string
  title: string
  description?: string
  price: number
  priceType?: 'perPerson' | 'total'
  icon?: string
  image?: TourImageForBooking
  /** Açık ise, seçildiğinde müşteriden serbest metin istenir (örn. otel adı). */
  requiresNote?: boolean
  /** requiresNote açıkken metin kutusunun etiketi (örn. "Otel Adınız"). */
  noteLabel?: string
}

export interface TourQuickFactsForBooking {
  durationText?: string
  availabilityText?: string
  meetingLocation?: string
  startTime?: string
  returnTime?: string
  language?: string
  groupType?: string
  maxCapacity?: number
}

export interface TourHostForBooking {
  name?: string
  /** Ünvan (örn. "Kaptan") — varsa isimle birlikte gösterilir. */
  title?: string
}

export interface TourForBooking {
  _id?: string
  title: string
  slug: string
  shortDescription?: string
  mainImage?: TourImageForBooking
  ticketClasses?: TicketClassForBooking[]
  seasonRules?: SeasonRule[]
  deposit?: DepositConfig
  /** Sanity: nakit / kapıda ödeme — online NestPay atlanır. */
  cashPaymentEnabled?: boolean
  /** Sanity: tek fiyat — sınıf seçimi yok, ilk bilet sınıfı kullanılır (bkz. lib/sanity/singlePrice.ts). */
  singlePrice?: boolean
  /** Sanity: biletteki "Tekne" satırı (boşsa Poseidon 2). */
  ticketBoatName?: string | null
  /** Sanity: özel tur — grup fiyatı, ödeme yok, yalnızca talep (bkz. lib/sanity/privateTour.ts). */
  privateTour?: boolean
  privateTourPrice?: number
  /** Özel turda seçilebilecek tekneler (bkz. lib/sanity/privateBoats.ts). */
  privateBoatPricing?: string | null
  privateBoats?: PrivateBoatRaw[] | null
  quickFacts?: TourQuickFactsForBooking
  /** "Nerede" bölümü: biletteki hareket noktasının harita bağlantısı. */
  whereSection?: { enabled?: boolean | null; locationMapLink?: string | null } | null
  /** Tur kaptanı/host — gerçek veri varsa biletin "Tekneniz" satırında gösterilir. */
  host?: TourHostForBooking
  highlights?: TourHighlightForBooking[]
  bookingRules?: BookingRules
  baseCapacity?: BaseCapacity
  availabilityOverrides?: AvailabilityOverride[]
  availability?: AvailabilityConfig
  pickupPoints?: PickupPoint[]
  mealMenu?: MealMenuForBooking
  foodMenu?: TourFoodMenuForBooking
  extras?: ExtraForBooking[]
}

/** Supabase bookings: tourId = Sanity _id (UUID), date "YYYY-MM-DD", classId "eco"|"premium"|"first", counts { adult, child, infant }, status "pending"|"paid". */
export function getTourIdForBooking(tour: TourForBooking | null | undefined): string | undefined {
  if (!tour) return undefined
  const id = tour._id ?? tour.slug
  return id && String(id).trim() ? String(id).trim() : undefined
}


export interface CalendarDay {
  date: string // YYYY-MM-DD
  minPrice: number | null
  isAvailable: boolean
  capacityByClass?: Record<string, number>
}

export interface PricingUnit {
  ageKey: string
  ageLabel: string
  unitPrice: number
  count: number
  subtotal: number
}

export interface ExtraLineItem {
  key: string
  title: string
  unitPrice: number
  priceType: 'perPerson' | 'total'
  quantity: number
  lineTotal: number
  /** Müşterinin girdiği ek bilgi (örn. otel adı) — requiresNote açık ekstralarda. */
  note?: string
}

export interface PricingSummary {
  unitPrices: PricingUnit[]
  extras: ExtraLineItem[]
  extrasTotal: number
  total: number
  depositPercent: number
  depositAmount: number
  remainingAmount: number
  currency?: string
  cashPaymentEnabled?: boolean
  /** Özel tur: total = grup fiyatı, kapora/ödeme yok. */
  privateTour?: boolean
  /** Özel turda seçilen teknenin adı (tekne seçimi varsa). */
  privateBoatName?: string
}

export interface BookingWizardState {
  tourSlug: string
  counts: { adult: number; child: number; baby: number }
  selectedDate: string | null
  selectedClassKey: string | null
  /** Özel turda seçilen tekne (turun privateBoats[]._key değeri). */
  selectedBoatKey?: string | null
  /** Seçilen ekstraların (Sanity `extras[]._key`) anahtar listesi. */
  selectedExtraKeys: string[]
  /** requiresNote açık ekstralar için girilen serbest metin (key → metin). */
  extraNotes: Record<string, string>
  /**
   * Kişi başı fiyatlanan ekstralar için seçilen kişi sayısı (key → adet, 1..totalPax).
   * Belirtilmeyen anahtarlar için varsayılan: totalPax (herkes için).
   */
  extraQuantities?: Record<string, number>
  /** First Class seçildiğinde seçilen localar (L1–L10). Her loca 2 kişilik; N kişi → N/2 loca. */
  firstClassLocas?: string[] | null
  /** Seçilen toplanma / alım noktası (Sanity pickupPoints varsa müşteri seçer). */
  meetingPoint?: string
  /** Tur mealMenu aktifken seçilen seçenek anahtarı (Sunucu etiketi Sanity’den doğrular). */
  mealPreferenceKey?: string
  customer: {
    firstName: string
    lastName: string
    email: string
    phoneCountryCode: string
    phone: string
    note?: string
    /** Ana yolcu cinsiyeti (bay/bayan). */
    gender?: 'male' | 'female' | ''
    /** WhatsApp ile rezervasyon bildirimi izni (varsayılan açık). */
    whatsappOptIn?: boolean
  }
  /** Ana rezervasyon sahibi dışındaki yolcular (sıra: kalan yetişkinler, çocuklar; bebekler counts.baby ile). */
  additionalTravelers: {
    firstName: string
    lastName: string
    mealPreferenceKey?: string
    gender?: 'male' | 'female' | ''
  }[]
  /** Bebekler için cinsiyet (counts.baby uzunluğunda). */
  infantGenders?: ('male' | 'female' | '')[]
  pricingSummary: PricingSummary | null
  step: 1 | 2 | 3 | 4
}

export const DEFAULT_BOOKING_STATE: Omit<BookingWizardState, 'tourSlug'> = {
  counts: { adult: 1, child: 0, baby: 0 },
  selectedDate: null,
  selectedClassKey: null,
  selectedBoatKey: null,
  selectedExtraKeys: [],
  extraNotes: {},
  extraQuantities: {},
  firstClassLocas: [],
  customer: { firstName: '', lastName: '', email: '', phoneCountryCode: '90', phone: '', note: '', gender: '', whatsappOptIn: true },
  additionalTravelers: [],
  infantGenders: [],
  pricingSummary: null,
  step: 1,
}

export const MAX_PAX_FALLBACK = 90
