import { client } from '@/lib/sanity'
import type { SiteLocale } from '@/lib/i18n/config'
import {
  POSEIDON_BOAT_AMENITIES,
  POSEIDON_BOAT_ENGINES,
  POSEIDON_BOAT_NAME,
  POSEIDON_BOAT_PHOTOS,
} from '@/lib/poseidonBoat'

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
  lengthMeters: number | null
  wc: number | null
  buildYear: number | null
  capacity: number | null
  cabins: number | null
  crew: number | null
  engines: number | null
  horsepower: number | null
  photos: string[]
  amenities: string[]
}

type BoatRow = {
  boat: {
    name?: string
    specs?: { length?: string | number; wc?: number; buildYear?: number; capacity?: number; cabins?: number; crew?: number }
  } | null
}

const query = `{
  "boat": *[_type == "boat" && !(_id in path("drafts.**")) && name match "Poseidon*"][0]{ name, specs }
}`

export async function getTourBoat(tourId: string | null | undefined, locale: SiteLocale): Promise<TourBoat | null> {
  if (!tourId || !POSEIDON_TOUR_IDS.has(tourId.replace(/^drafts\./, ''))) return null
  let boat: BoatRow['boat'] = null
  try {
    boat = (await client.fetch<BoatRow>(query)).boat
  } catch {
    // Sanity'ye ulaşılamazsa uzunluk ve tuvalet gibi alanlar gizlenir, tekne yine görünür.
  }
  const specs = boat?.specs ?? {}
  const meters = parseFloat(String(specs.length ?? '').replace(',', '.'))
  return {
    name: boat?.name?.trim() || POSEIDON_BOAT_NAME,
    lengthMeters: Number.isFinite(meters) ? meters : null,
    wc: specs.wc ?? null,
    buildYear: specs.buildYear ?? null,
    capacity: specs.capacity ?? null,
    cabins: specs.cabins ?? null,
    crew: specs.crew ?? null,
    engines: POSEIDON_BOAT_ENGINES.count,
    horsepower: POSEIDON_BOAT_ENGINES.horsepower,
    photos: POSEIDON_BOAT_PHOTOS,
    amenities: POSEIDON_BOAT_AMENITIES[locale],
  }
}
