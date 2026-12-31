import type { Tour } from '@/lib/sanity/getTourFull'
import { getTourMeetingPoint } from '@/lib/tourMeetingPoint'

export type TourHeaderFacts = {
  /** Sanity'de grup tipi girilmemişse null: satır gösterilmez. */
  groupKind: 'group' | 'private' | null
  /** Turun kendi güven rozetlerindeki iptal metni; tura özel girilmemişse null (süre uydurulmaz). */
  cancellationText: string | null
  /** Kalkış satırı "Tur öncesi bilgiler"deki buluşma noktasına iner. */
  meetingHref: string | null
}

const CANCELLATION = /iptal|cancel|storn|отмен/i

/** Tur ve rezervasyon sayfası başlığındaki bilgi satırlarının turdan okunan kısmı. */
export function getTourHeaderFacts(tour: Tour): TourHeaderFacts {
  return {
    groupKind: tour.privateTour ? 'private' : tour.quickFacts?.groupType?.trim() ? 'group' : null,
    cancellationText: tour.bookingCard?.trustBadges?.find((b) => CANCELLATION.test(b))?.trim() || null,
    meetingHref: getTourMeetingPoint(tour) ? '#meeting-point' : null,
  }
}
