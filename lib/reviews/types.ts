import type { SiteLocale } from '@/lib/i18n/config'

export type ReviewStatus = 'published' | 'pending' | 'hidden' | 'private'
export type RequestStatus = 'pending' | 'sent' | 'failed' | 'skipped'

export type ReviewPhoto = {
  path: string
  thumbPath: string
  width: number
  height: number
  hidden?: boolean
}

/** Orijinal dil dışındaki çeviriler. */
export type ReviewTranslations = Partial<Record<SiteLocale, string>>

export type GooglePlaceLink = {
  placeId: string
  label: string
  tourIds: string[]
}

export type ReviewSettings = {
  requestsEnabled: boolean
  autoPublish: boolean
  requireCheckin: boolean
  googlePlaces: GooglePlaceLink[]
  updatedAt: string | null
  updatedBy: string | null
}

export type ReviewRequest = {
  id: string
  bookingId: string
  token: string
  tourId: string | null
  tourTitle: string | null
  tourDate: string | null
  firstName: string | null
  lastName: string | null
  email: string | null
  locale: SiteLocale
  status: RequestStatus
  attempts: number
  sentAt: string | null
  openedAt: string | null
  error: string | null
  createdBy: string | null
  createdAt: string
}

export type GuestReview = {
  id: string
  requestId: string | null
  bookingId: string | null
  tourId: string | null
  tourTitle: string | null
  tourDate: string | null
  displayName: string
  rating: number
  comment: string | null
  locale: SiteLocale
  /** Yorumun yazıldığı dil (ISO 639-1); bilinmiyorsa null. */
  originalLanguage: string | null
  translations: ReviewTranslations
  translatedAt: string | null
  translationError: string | null
  consentPublic: boolean
  status: ReviewStatus
  photos: ReviewPhoto[]
  moderatedAt: string | null
  moderatedBy: string | null
  createdAt: string
}

export type GooglePlaceStats = {
  placeId: string
  name: string | null
  rating: number | null
  reviewCount: number | null
  mapsUrl: string | null
  fetchedAt: string | null
  error: string | null
}

/** Sitede gösterilen, dile göre hazırlanmış misafir yorumu. */
export type PublicGuestReview = {
  id: string
  displayName: string
  rating: number
  /** Ziyaretçinin dilinde metin (çeviri yoksa orijinal). */
  text: string | null
  /** Metin çeviriyse orijinali; değilse null. */
  original: string | null
  /** Orijinal dilin adı, ziyaretçinin dilinde ("İngilizce"). */
  originalLanguageLabel: string | null
  tourDate: string | null
  createdAt: string
  photos: { url: string; thumbUrl: string; width: number; height: number }[]
}

/** Bir turun Google puanı (bağlı işletme kaydından). */
export type LiveRating = { rating: number; reviewCount: number; mapsUrl: string | null }
