import HomePopularYachtCard from '@/components/home/HomePopularYachtCard'
import { TOUR_ARROW_LABELS } from '@/components/OtherToursSection'
import TourCard, { type TourListItem } from '@/components/tours/TourCard'
import CardCarouselSection from '@/components/ui/CardCarouselSection'
import ScrollReveal from '@/components/ui/ScrollReveal'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { getYachtUi } from '@/lib/i18n/yachtUi'
import { mapSanityYachtRowsToHomeCards } from '@/lib/mapYachtListItem'
import { toursForYachtQuery } from '@/lib/queries'
import { applyLiveRating, getLiveRatings } from '@/lib/reviews/public'
import { client } from '@/lib/sanity'
import { mapTourCards, type TourCardRaw } from '@/lib/tours/mapTourCards'
import { pickSimilarYachts } from '@/lib/yachtDetailContent'
import { yachtRentalsAllQuery } from '@/lib/yachtQueries'
import type { SanityYachtCardRow, YachtRentalDocument } from '@/lib/yachtTypes'

async function loadTours(yacht: YachtRentalDocument, locale: SiteLocale): Promise<TourListItem[]> {
  const relatedSlugs = (yacht.relatedTours ?? []).map((t) => t?.slug).filter(Boolean)
  try {
    const [rows, liveRatings] = await Promise.all([
      client.fetch<TourCardRaw[]>(toursForYachtQuery, { yachtId: yacht._id, relatedSlugs }, { useCdn: true }),
      getLiveRatings(),
    ])
    return (await mapTourCards(rows ?? [], locale)).map((t) => applyLiveRating(t, liveRatings))
  } catch (err) {
    console.error('[yat-kiralama] recommended tours failed', { yacht: yacht.slug, err })
    return []
  }
}

async function loadYachts(): Promise<SanityYachtCardRow[]> {
  try {
    return (await client.fetch<SanityYachtCardRow[]>(yachtRentalsAllQuery, {}, { useCdn: true })) ?? []
  } catch (err) {
    console.error('[yat-kiralama] similar yachts failed', err)
    return []
  }
}

/** Yat detayının altı: teknenin seçilebildiği özel turlar ve benzer tekneler. */
export default async function YachtRelatedSections({
  yacht,
  locale,
}: {
  yacht: YachtRentalDocument
  locale: SiteLocale
}) {
  const ui = getYachtUi(locale)
  const [tours, allYachts] = await Promise.all([loadTours(yacht, locale), loadYachts()])
  const yachts = mapSanityYachtRowsToHomeCards(pickSimilarYachts(yacht, allYachts))

  return (
    <>
      {tours.length > 0 ? (
        <ScrollReveal className="mt-8 sm:mt-4">
          <CardCarouselSection
            headingId="yacht-tours"
            heading={ui.relatedToursHeading}
            prevLabel={TOUR_ARROW_LABELS[locale].prev}
            nextLabel={TOUR_ARROW_LABELS[locale].next}
          >
            {tours.map((tour) => (
              <TourCard key={tour._id} tour={tour} locale={locale} />
            ))}
          </CardCarouselSection>
        </ScrollReveal>
      ) : null}
      {yachts.length > 0 ? (
        <ScrollReveal className="mt-8 sm:mt-4">
          <CardCarouselSection
            headingId="yacht-related"
            heading={ui.relatedYachtsHeading}
            prevLabel={ui.relatedYachtsPrev}
            nextLabel={ui.relatedYachtsNext}
            viewAll={{ href: withLocalePath(locale, '/yat-kiralama'), label: ui.viewAllYachts }}
          >
            {yachts.map((item) => (
              <HomePopularYachtCard key={item._id} yacht={item} locale={locale} />
            ))}
          </CardCarouselSection>
        </ScrollReveal>
      ) : null}
    </>
  )
}
