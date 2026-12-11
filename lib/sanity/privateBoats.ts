import { privateTourGroupPrice } from '@/lib/sanity/privateTour'

/**
 * Özel turda tekne seçimi. Sanity'de turun "Seçilebilecek tekneler" listesi
 * doluysa müşteri rezervasyonda kişi & tarihten sonra tekne seçer; liste boşsa
 * akış eskisi gibidir (tekne adımı yok).
 *
 * Teknenin bu turdaki fiyatı:
 *  1. Listede o tekneye bu tur için fiyat girildiyse o fiyat;
 *  2. değilse "Her teknenin kendi fiyatı" seçiliyse teknenin yat kiralamadaki
 *     günlük başlangıç fiyatı (`priceFrom`);
 *  3. değilse turun grup fiyatı (tüm teknelerde aynı).
 * Turun gösterilen fiyatı en ucuz teknenin fiyatıdır; fiyatlar farklıysa
 * "Başlangıç fiyatı" olarak gösterilir.
 *
 * Aynı hesap hem tarayıcıda (sihirbaz) hem sunucuda (/api/bookings) kullanılır;
 * sunucu istemcinin gönderdiği fiyata güvenmez.
 */

export type PrivateBoatPricingMode = 'perBoat' | 'fixed'

export type PrivateBoatRaw = {
  key?: string | null
  recommended?: boolean | null
  price?: number | null
  yacht?: {
    _id?: string | null
    name?: string | null
    slug?: string | null
    priceFrom?: number | null
    specifications?: {
      buildYear?: number | null
      capacity?: number | null
      cabins?: number | null
      wc?: string | number | null
      length?: string | number | null
      crew?: string | number | null
    } | null
    amenities?: string[] | null
    mainImage?: { url?: string | null; alt?: string | null } | null
    gallery?: { url?: string | null; alt?: string | null }[] | null
    blockedDates?: string[] | null
    blockedDatesDaily?: string[] | null
  } | null
}

export type PrivateBoatFields = {
  privateTour?: boolean | null
  privateTourPrice?: number | null
  privateBoatPricing?: string | null
  privateBoats?: PrivateBoatRaw[] | null
}

export type PrivateBoatImage = { url: string; alt: string | null }

export type PrivateBoatOption = {
  key: string
  name: string
  slug: string | null
  recommended: boolean
  /** Bu turda teknenin toplam (grup) fiyatı, ₺. */
  price: number
  capacity: number | null
  cabins: number | null
  wc: string | null
  /** "14 m" biçiminde. */
  length: string | null
  buildYear: number | null
  crew: string | null
  amenities: string[]
  /** Ana fotoğraf önce, sonra galeri. */
  images: PrivateBoatImage[]
  /** Günlük kiralamada kapalı günler (YYYY-MM-DD). */
  blockedDates: string[]
}

const positive = (n: unknown): number | null => {
  const v = Number(n)
  return Number.isFinite(v) && v > 0 ? v : null
}

const text = (v: unknown): string | null => {
  if (v == null) return null
  const s = String(v).trim()
  return s ? s : null
}

/** "24", "24 metre", "24 metrem" → "24 m". Sayı yoksa olduğu gibi. */
function normalizeLength(v: unknown): string | null {
  const s = text(v)
  if (!s) return null
  const m = s.match(/\d+(?:[.,]\d+)?/)
  return m ? `${m[0].replace('.', ',')} m` : s
}

export function privateBoatPricingMode(tour: PrivateBoatFields | null | undefined): PrivateBoatPricingMode {
  return tour?.privateBoatPricing === 'perBoat' ? 'perBoat' : 'fixed'
}

/** Turda seçilebilecek tekneler (fiyatı çözülmüş). Özel tur değilse ya da liste boşsa []. */
export function privateBoatOptions(tour: PrivateBoatFields | null | undefined): PrivateBoatOption[] {
  const groupPrice = privateTourGroupPrice(tour)
  if (groupPrice === null) return []
  const mode = privateBoatPricingMode(tour)
  const seen = new Set<string>()
  const out: PrivateBoatOption[] = []
  for (const row of tour?.privateBoats ?? []) {
    const y = row?.yacht
    const key = text(row?.key)
    const name = text(y?.name)
    if (!y || !key || !name || seen.has(key)) continue
    const price = positive(row?.price) ?? (mode === 'perBoat' ? positive(y.priceFrom) : null) ?? groupPrice
    const spec = y.specifications ?? {}
    const images = [y.mainImage, ...(y.gallery ?? [])]
      .map((img) => ({ url: text(img?.url), alt: text(img?.alt) }))
      .filter((img): img is PrivateBoatImage => !!img.url)
      .filter((img, i, all) => all.findIndex((o) => o.url === img.url) === i)
    const daily = (y.blockedDatesDaily ?? []).filter(Boolean)
    seen.add(key)
    out.push({
      key,
      name,
      slug: text(y.slug),
      recommended: row?.recommended === true,
      price,
      capacity: positive(spec.capacity),
      cabins: positive(spec.cabins),
      wc: text(spec.wc),
      length: normalizeLength(spec.length),
      buildYear: positive(spec.buildYear),
      crew: text(spec.crew),
      amenities: (y.amenities ?? []).map((a) => String(a ?? '').trim()).filter(Boolean),
      images,
      blockedDates: (daily.length > 0 ? daily : (y.blockedDates ?? [])).map((d) => String(d).slice(0, 10)),
    })
  }
  return out
}

export function findPrivateBoat(
  tour: PrivateBoatFields | null | undefined,
  key: string | null | undefined
): PrivateBoatOption | null {
  if (!key) return null
  return privateBoatOptions(tour).find((b) => b.key === key) ?? null
}

/** Turun gösterilen fiyatı: tekne varsa en ucuz teknenin fiyatı, yoksa grup fiyatı. */
export function privateTourStartingPrice(tour: PrivateBoatFields | null | undefined): number | null {
  const boats = privateBoatOptions(tour)
  if (boats.length === 0) return privateTourGroupPrice(tour)
  return Math.min(...boats.map((b) => b.price))
}

/** Tekne fiyatları farklıysa fiyat "Başlangıç fiyatı" diye gösterilir. */
export function privateTourHasPriceRange(tour: PrivateBoatFields | null | undefined): boolean {
  const prices = new Set(privateBoatOptions(tour).map((b) => b.price))
  return prices.size > 1
}

export type PrivateBoatBlockReason = 'capacity' | 'blocked'

/** Tekne bu tarih / kişi sayısı için seçilemiyorsa nedeni; seçilebiliyorsa null. */
export function privateBoatBlockReason(
  boat: PrivateBoatOption,
  date: string | null | undefined,
  totalPax: number
): PrivateBoatBlockReason | null {
  if (boat.capacity != null && totalPax > boat.capacity) return 'capacity'
  if (date && boat.blockedDates.includes(date.slice(0, 10))) return 'blocked'
  return null
}

/** Özel turda kişi üst sınırı: tekne varsa en büyük teknenin kapasitesi, yoksa turun sınırı. */
export function privateBoatsMaxPax(boats: PrivateBoatOption[], fallback: number): number {
  const caps = boats.map((b) => b.capacity).filter((c): c is number => c != null)
  return caps.length === boats.length && caps.length > 0 ? Math.max(...caps) : fallback
}
