import { unstable_cache } from 'next/cache'
import type { SiteLocale } from '@/lib/i18n/config'
import { languageName } from './text'
import type { LiveRating, PublicGuestReview, ReviewTranslations } from './types'

/**
 * Sitenin okuduğu yorum verisi (tur sayfası, tur kartları). Next veri
 * önbelleğinde tutulur; yeni yorum gelince veya yönetici bir yorumu
 * yayımlayınca/gizleyince etiketle yenilenir (revalidateTag).
 * Yorum tabloları kurulmamışsa ya da Supabase'e ulaşılamazsa site eskisi gibi
 * çalışır: boş liste / Sanity'deki puan.
 */

export const GUEST_REVIEWS_TAG = 'guest-reviews'
export const GOOGLE_RATINGS_TAG = 'google-ratings'

/** Bu kadar eski Google verisi gösterilmez (günlük görev çalışmıyorsa). */
const RATING_MAX_AGE_MS = 30 * 86_400_000

type CachedReview = {
  id: string
  tourId: string | null
  displayName: string
  rating: number
  comment: string | null
  originalLanguage: string | null
  translations: ReviewTranslations
  tourDate: string | null
  createdAt: string
  photos: { url: string; thumbUrl: string; width: number; height: number }[]
}

const loadPublishedReviews = unstable_cache(
  async (): Promise<CachedReview[]> => {
    try {
      const db = await import('./db')
      const rows = await db.listPublishedReviews(null, 500)
      return rows.map((r) => ({
        id: r.id,
        tourId: r.tourId,
        displayName: r.displayName,
        rating: r.rating,
        comment: r.comment,
        originalLanguage: r.originalLanguage,
        translations: r.translations,
        tourDate: r.tourDate,
        createdAt: r.createdAt,
        photos: r.photos
          .filter((p) => !p.hidden)
          .map((p) => ({ url: db.photoUrl(p.path), thumbUrl: db.photoUrl(p.thumbPath), width: p.width, height: p.height })),
      }))
    } catch (e) {
      console.warn('[reviews/public] misafir yorumları okunamadı:', e instanceof Error ? e.message : e)
      return []
    }
  },
  ['guest-reviews-published-v1'],
  { revalidate: 900, tags: [GUEST_REVIEWS_TAG] }
)

function localize(r: CachedReview, locale: SiteLocale): PublicGuestReview {
  let text = r.comment
  let original: string | null = null
  let originalLanguageLabel: string | null = null
  if (r.comment && r.originalLanguage && r.originalLanguage !== locale) {
    const translated = r.translations[locale]
    if (translated) {
      text = translated
      original = r.comment
      originalLanguageLabel = languageName(r.originalLanguage, locale)
    }
  }
  return {
    id: r.id,
    displayName: r.displayName,
    rating: r.rating,
    text,
    original,
    originalLanguageLabel,
    tourDate: r.tourDate,
    createdAt: r.createdAt,
    photos: r.photos,
  }
}

/** Bir turun yayımlanmış misafir yorumları, ziyaretçinin diline göre. */
export async function getGuestReviewsForTour(tourId: string | null | undefined, locale: SiteLocale): Promise<PublicGuestReview[]> {
  if (!tourId) return []
  const all = await loadPublishedReviews()
  return all.filter((r) => r.tourId === tourId).map((r) => localize(r, locale))
}

type LiveRatingsData = { byTour: Record<string, LiveRating>; site: LiveRating | null }

const loadLiveRatings = unstable_cache(
  async (): Promise<LiveRatingsData> => {
    try {
      const db = await import('./db')
      const [settings, stats] = await Promise.all([db.getReviewSettings(), db.listGoogleStats()])
      const byPlace = new Map(stats.map((s) => [s.placeId, s]))
      const byTour: Record<string, LiveRating> = {}
      let site: LiveRating | null = null
      const now = Date.now()
      settings.googlePlaces.forEach((place, i) => {
        const s = byPlace.get(place.placeId)
        if (!s || s.rating == null || s.reviewCount == null || !s.fetchedAt) return
        if (now - Date.parse(s.fetchedAt) > RATING_MAX_AGE_MS) return
        const live = { rating: s.rating, reviewCount: s.reviewCount, mapsUrl: s.mapsUrl }
        // Listedeki ilk işletme sitenin genel Google puanıdır (alt bilgi).
        if (i === 0) site = live
        for (const tourId of place.tourIds) byTour[tourId] = live
      })
      return { byTour, site }
    } catch (e) {
      console.warn('[reviews/public] Google puanları okunamadı:', e instanceof Error ? e.message : e)
      return { byTour: {}, site: null }
    }
  },
  ['google-live-ratings-v2'],
  { revalidate: 3600, tags: [GOOGLE_RATINGS_TAG] }
)

/** Tur _id → Google'daki güncel puan (yalnızca yönetim panelinde bir işletmeye bağlanan turlar). */
export async function getLiveRatings(): Promise<Record<string, LiveRating>> {
  return (await loadLiveRatings()).byTour
}

/** Sitenin genel Google puanı: yönetim panelindeki listede ilk sıradaki işletme. */
export async function getSiteLiveRating(): Promise<LiveRating | null> {
  return (await loadLiveRatings()).site
}

/**
 * Tur kartı/sayfası verisine güncel Google puanını uygular. Bağlı olmayan
 * turlar Sanity'deki puanla kalır.
 */
export function applyLiveRating<T extends { _id?: string | null; rating?: number | null; reviewCount?: number | null }>(
  item: T,
  ratings: Record<string, LiveRating>
): T {
  const live = item._id ? ratings[item._id] : undefined
  if (!live) return item
  return { ...item, rating: live.rating, reviewCount: live.reviewCount }
}
