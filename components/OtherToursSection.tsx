import CardCarouselSection from '@/components/ui/CardCarouselSection'
import { VIEW_ALL_TOURS_LABEL } from '@/lib/i18n/strings/viewAllTours'
import { withLocalePath } from '@/lib/i18n/paths'
import TourCard from '@/components/tours/TourCard'
import type { TourListItem } from '@/components/tours/TourCard'
import type { SiteLocale } from '@/lib/i18n/config'

export type OtherToursSectionProps = {
  items: TourListItem[]
  locale?: SiteLocale
}

const HEADING: Record<SiteLocale, string> = {
  tr: 'Bunlar da hoşunuza gidebilir',
  en: 'You may also like',
  de: 'Das könnte Ihnen auch gefallen',
  ru: 'Вам также может понравиться',
}

export const TOUR_ARROW_LABELS: Record<SiteLocale, { prev: string; next: string }> = {
  tr: { prev: 'Önceki turlar', next: 'Sonraki turlar' },
  en: { prev: 'Previous tours', next: 'Next tours' },
  de: { prev: 'Vorherige Touren', next: 'Nächste Touren' },
  ru: { prev: 'Предыдущие туры', next: 'Следующие туры' },
}

/** Tur detay sayfasının en altında (yorumların altında) — mevcut turu hariç tutan diğer turlar. */
export default function OtherToursSection({ items, locale = 'tr' }: OtherToursSectionProps) {
  if (!items.length) return null

  return (
    <CardCarouselSection
      headingId="other-tours-heading"
      heading={HEADING[locale]}
      prevLabel={TOUR_ARROW_LABELS[locale].prev}
      nextLabel={TOUR_ARROW_LABELS[locale].next}
      viewAll={{ href: withLocalePath(locale, '/turlar'), label: VIEW_ALL_TOURS_LABEL[locale] }}
    >
      {items.map((tour) => (
        <TourCard key={tour._id} tour={tour} locale={locale} />
      ))}
    </CardCarouselSection>
  )
}
