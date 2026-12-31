import { client, urlFor } from '@/lib/sanity'
import type { SiteLocale } from '@/lib/i18n/config'
import { translateTextArray } from '@/lib/i18n/runtimeTranslate'

/**
 * Poseidon 2 ile yapılan turlar: yalnızca bu turlarda "Tekneniz"
 * satırı görünür. Anahtar Sanity tur _id'si (özel yat ve dalış turları başka tekneyle).
 */
const POSEIDON_TOUR_IDS = new Set([
  '86942097-bbba-45d9-91b6-3397f870ddb1', // Çeşme Adalar & Koylar Turu
  'd430b103-80bd-460c-bc9c-0dad6cff54bb', // İzmir Çıkışlı Çeşme Tekne Turu
])

export type TourBoat = {
  name: string
  imageUrl: string | null
  lengthMeters: number | null
  wc: number | null
  buildYear: number | null
  capacity: number | null
  cabins: number | null
  crew: number | null
  /** Kapak ve galeri, tekrarsız. */
  photos: string[]
  amenities: string[]
}

type ImageRow = { asset?: { _ref: string } } | null

type BoatRow = {
  boat: {
    name?: string
    coverImage?: ImageRow
    gallery?: ImageRow[]
    amenities?: string[]
    specs?: { length?: string | number; wc?: number; buildYear?: number; capacity?: number; cabins?: number; crew?: number }
  } | null
}

const query = `{
  "boat": *[_type == "boat" && !(_id in path("drafts.**")) && name match "Poseidon*"][0]{ name, coverImage, gallery, amenities, specs }
}`

export async function getTourBoat(tourId: string | null | undefined, locale: SiteLocale): Promise<TourBoat | null> {
  if (!tourId || !POSEIDON_TOUR_IDS.has(tourId.replace(/^drafts\./, ''))) return null
  try {
    const { boat } = await client.fetch<BoatRow>(query)
    if (!boat?.name) return null
    const specs = boat.specs ?? {}
    const refs = [boat.coverImage, ...(boat.gallery ?? [])].flatMap((img) => (img?.asset?._ref ? [img.asset._ref] : []))
    const meters = parseFloat(String(specs.length ?? '').replace(',', '.'))
    return {
      name: boat.name.trim(),
      imageUrl: boat.coverImage?.asset ? urlFor(boat.coverImage.asset).width(440).height(330).auto('format').url() : null,
      lengthMeters: Number.isFinite(meters) ? meters : null,
      wc: specs.wc ?? null,
      buildYear: specs.buildYear ?? null,
      capacity: specs.capacity ?? null,
      cabins: specs.cabins ?? null,
      crew: specs.crew ?? null,
      photos: [...new Set(refs)].map((ref) => urlFor(ref).width(1800).quality(85).auto('format').url()),
      amenities: await translateTextArray(boat.amenities, locale),
    }
  } catch {
    return null
  }
}
