import type { Tour } from '@/lib/sanity/getTourFull'

export type TourMapPoint = { lat: number; lng: number; embedUrl: string }

export type TourMeetingPoint = {
  /** Birden çok satır girilmişse (İzmir çıkışlı tur) alım noktaları listesi olarak gösterilir. */
  kind: 'meeting' | 'pickup'
  lines: string[]
  mapHref: string | null
  map: TourMapPoint | null
}

/** Konum, "Yol tarifi" bağlantısındaki hedeften okunur (destination=enlem,boylam). */
export function getMapPoint(embedUrl: string | null | undefined, mapHref: string | null): TourMapPoint | null {
  const embed = embedUrl?.trim()
  const at = mapHref ? /[?&]destination=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i.exec(mapHref) : null
  if (!at || !embed?.startsWith('https://www.google.com/maps/embed')) return null
  return { lat: Number(at[1]), lng: Number(at[2]), embedUrl: embed }
}

/** "Tur öncesi bilgiler"deki buluşma noktası: Sanity'deki "Nerede" alanları, yoksa kalkış yeri. */
export function getTourMeetingPoint(tour: Tour): TourMeetingPoint | null {
  const where = tour.whereSection?.enabled ? tour.whereSection : null
  const address = (where?.meetingPointAddress ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const mapLink = where?.locationMapLink?.trim()
  const mapHref = mapLink && /^https?:\/\//.test(mapLink) ? mapLink : null
  const map = getMapPoint(where?.mapEmbedUrl, mapHref)
  if (address.length > 1) return { kind: 'pickup', lines: address, mapHref, map }

  const place = tour.quickFacts?.meetingLocation?.trim()
  const lines = [place, address[0]].filter((l): l is string => Boolean(l))
  return lines.length ? { kind: 'meeting', lines, mapHref, map } : null
}
