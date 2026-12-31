import { urlFor } from '@/lib/sanity'
import type { TourPageUi } from '@/lib/i18n/tourPageUi'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import ReviewsList, { type ReviewListItem } from './ReviewsList'
import { GUEST_REVIEWS_TEXT, reviewMonthLabel } from '@/lib/reviews/text'
import type { LiveRating, PublicGuestReview } from '@/lib/reviews/types'
import styles from './ReviewsSection.module.css'

interface ReviewItemAvatar {
  asset?: { _ref?: string; _type?: string }
  url?: string
  metadata?: { lqip?: string; dimensions?: { width: number; height: number } }
}

interface ReviewItem {
  name: string
  title: string
  description: string
  rating?: number
  avatar?: ReviewItemAvatar
}

export interface ReviewsSectionProps {
  tourUi?: TourPageUi
  /** Tur sonrası davetle gelen, yayımlanmış misafir yorumları (ziyaretçinin dilinde). */
  guestReviews?: PublicGuestReview[]
  /** Google'dan her gün güncellenen puan (yönetim panelinde bu tura bağlıysa). */
  liveRating?: LiveRating | null
  reviewsUrl?: string
  reviewsSection?: {
    enabled?: boolean
    reviewCount?: number
    ratingValue?: number
    ratingDots?: number
    sourceLabel?: string
    moreLinkText?: string
    moreLinkUrl?: string
    items?: ReviewItem[]
  }
}

function localeTagForNumbers(locale: TourPageUi['locale']): string {
  if (locale === 'de') return 'de-DE'
  if (locale === 'en') return 'en-US'
  if (locale === 'ru') return 'ru-RU'
  return 'tr-TR'
}

function verifiedGuestLabel(locale: TourPageUi['locale']): string {
  if (locale === 'en') return 'Verified guest'
  if (locale === 'de') return 'Verifizierter Gast'
  if (locale === 'ru') return 'Проверенный гость'
  return 'Doğrulanmış misafir'
}

function loadMoreLabel(locale: TourPageUi['locale']): string {
  if (locale === 'en') return 'Show more reviews'
  if (locale === 'de') return 'Weitere Bewertungen anzeigen'
  if (locale === 'ru') return 'Показать больше отзывов'
  return 'Daha fazla yorum göster'
}

function readMoreLabel(locale: TourPageUi['locale']): string {
  if (locale === 'en') return 'Read more'
  if (locale === 'de') return 'Weiterlesen'
  if (locale === 'ru') return 'Читать далее'
  return 'Devamını oku'
}

function closeLabel(locale: TourPageUi['locale']): string {
  if (locale === 'en') return 'Close'
  if (locale === 'de') return 'Schließen'
  if (locale === 'ru') return 'Закрыть'
  return 'Kapat'
}

function allReviewsLabel(locale: TourPageUi['locale']): string {
  if (locale === 'en') return 'See all reviews'
  if (locale === 'de') return 'Alle Bewertungen ansehen'
  if (locale === 'ru') return 'Все отзывы'
  return 'Tüm yorumları gör'
}

export default function ReviewsSection({
  tourUi: tourUiProp,
  guestReviews = [],
  liveRating = null,
  reviewsSection: sectionProp,
  reviewsUrl,
}: ReviewsSectionProps) {
  const tourUi = tourUiProp ?? getTourPageUi('tr')
  const locale = tourUi.locale
  const guestText = GUEST_REVIEWS_TEXT[locale]
  const reviewsSection = sectionProp?.enabled === false ? undefined : sectionProp

  const allItems = reviewsSection?.items || []
  // Yalnızca yazılı yorumu ya da fotoğrafı olan misafir değerlendirmeleri listelenir.
  const guestItems: ReviewListItem[] = guestReviews
    .filter((g) => (g.text && g.text.trim()) || g.photos.length > 0)
    .map((g) => ({
      key: g.id,
      verified: true,
      name: g.displayName,
      sourceLabel: verifiedGuestLabel(locale),
      dateLabel: reviewMonthLabel(g.tourDate ?? g.createdAt, locale),
      description: g.text ?? '',
      rating: g.rating,
      avatarSrc: null,
      original: g.original,
      translatedNote: g.original && g.originalLanguageLabel ? guestText.translatedFrom(g.originalLanguageLabel) : null,
      photos: g.photos.map((p) => ({ ...p, alt: guestText.photoAlt(g.displayName) })),
    }))
  if (allItems.length + guestItems.length < 1) return null

  const reviewCount =
    liveRating?.reviewCount ??
    (typeof reviewsSection?.reviewCount === 'number' ? reviewsSection.reviewCount : undefined)
  const numLocale = localeTagForNumbers(tourUi.locale)
  const itemsFromGoogle = /google/i.test(reviewsSection?.sourceLabel ?? 'Google')
  // Google işareti yalnızca kaynak açıkça Google girildiyse (ya da puan Google'dan canlı geliyorsa) çıkar.
  const itemsMarkedGoogle = /google/i.test(reviewsSection?.sourceLabel ?? '')
  const allReviewsHref =
    reviewsSection?.moreLinkUrl?.trim() || reviewsUrl?.trim() || liveRating?.mapsUrl?.trim() || null

  const sanityItems: ReviewListItem[] = allItems.map((it) => ({
    name: it.name,
    fromGoogle: itemsMarkedGoogle,
    sourceLabel: itemsFromGoogle ? tourUi.reviewExcerptSourceLabel : reviewsSection?.sourceLabel,
    title: it.title?.trim() || null,
    description: it.description,
    rating: typeof it.rating === 'number' ? it.rating : 5,
    avatarSrc: it.avatar?.asset ? urlFor(it.avatar.asset).width(88).height(88).auto('format').url() : it.avatar?.url ?? null,
    avatarLqip: it.avatar?.metadata?.lqip,
  }))
  const listItems = [...guestItems, ...sanityItems]

  return (
    <section id="all-reviews" className="scroll-mt-24" aria-labelledby="tour-reviews-heading">
      <h2 id="tour-reviews-heading" className="tourSectionHeading">
        {reviewCount != null
          ? `${reviewCount.toLocaleString(numLocale)} ${tourUi.reviewsCountSuffix}`
          : tourUi.reviewsSectionTitle}
      </h2>

      <ReviewsList
        items={listItems}
        loadMoreLabel={loadMoreLabel(tourUi.locale)}
        readMoreLabel={readMoreLabel(tourUi.locale)}
        closeLabel={closeLabel(tourUi.locale)}
        allReviews={
          allReviewsHref
            ? { href: allReviewsHref, label: allReviewsLabel(tourUi.locale) }
            : null
        }
        guestLabels={{
          photosTitle: guestText.photosTitle,
          showOriginal: guestText.showOriginal,
          showTranslation: guestText.showTranslation,
          close: guestText.close,
          prev: guestText.prev,
          next: guestText.next,
        }}
      />
    </section>
  )
}
