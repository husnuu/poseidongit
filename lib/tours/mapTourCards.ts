import type { TourListItem } from '@/components/tours/TourCard'
import type { SiteLocale } from '@/lib/i18n/config'
import { mergeTourForLocale, tourFieldHasManualTranslation } from '@/lib/i18n/mergeTourForLocale'
import { translateText } from '@/lib/i18n/runtimeTranslate'
import { tourCoverImageUrl } from '@/lib/sanityImage'

export type TourCardRaw = {
  _id: string
  title?: string | null
  slug?: string | null
  shortDescription?: string | null
  durationLabel?: string | null
  departureLabel?: string | null
  priceFrom?: number | null
  rating?: number | null
  reviewCount?: number | null
  reviewsUrl?: string | null
  isPopular?: boolean | null
  cardDiscount?: { enabled?: boolean | null; percentage?: number | null } | null
  mainImage?: { asset?: { _ref: string }; alt?: string | null } | null
  translations?: unknown
}

/** Tur sorgusu satırlarını TourCard verisine çevirir ve yerelleştirir (elle çeviri varsa o,
    yoksa anlık çeviri). Tur ve yat detay sayfalarının alt bölümleri kullanır. */
export async function mapTourCards(raw: TourCardRaw[], locale: SiteLocale): Promise<TourListItem[]> {
  return Promise.all(
    raw.map(async (t) => {
      const rawItem = t as unknown as Record<string, unknown>
      const merged = mergeTourForLocale(rawItem, locale) as unknown as TourCardRaw
      const [title, shortDescription, durationLabel, departureLabel] = await Promise.all([
        tourFieldHasManualTranslation(rawItem, locale, 'title')
          ? merged.title
          : translateText(merged.title, locale),
        tourFieldHasManualTranslation(rawItem, locale, 'shortDescription')
          ? merged.shortDescription
          : translateText(merged.shortDescription, locale),
        translateText(merged.durationLabel, locale),
        translateText(merged.departureLabel, locale),
      ])
      return {
        _id: merged._id,
        title: title || merged.title || '',
        slug: merged.slug ?? null,
        shortDescription: shortDescription ?? null,
        durationLabel: durationLabel || merged.durationLabel || null,
        departureLabel: departureLabel || merged.departureLabel || null,
        priceFrom: merged.priceFrom ?? null,
        privateTour: Boolean((merged as { privateTour?: boolean | null }).privateTour),
        privateTourPriceFrom: Boolean((merged as { privateTourPriceFrom?: boolean | null }).privateTourPriceFrom),
        rating: merged.rating ?? null,
        reviewCount: merged.reviewCount ?? null,
        reviewsUrl: merged.reviewsUrl ?? null,
        isPopular: merged.isPopular ?? false,
        cardDiscount: merged.cardDiscount ?? null,
        coverImageUrl: tourCoverImageUrl(merged.mainImage?.asset ?? null),
        coverImageAlt: merged.mainImage?.alt ?? null,
      }
    })
  )
}
