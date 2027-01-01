'use client'

import { useRef, useEffect, useState } from 'react'
import HomeCardStrip from '@/components/home/HomeCardStrip'
import { TOUR_ARROW_LABELS } from '@/components/OtherToursSection'
import TourCard from '@/components/tours/TourCard'
import type { TourListItem } from '@/components/tours/TourCard'
import SectionButton from '@/components/home/SectionButton'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { VIEW_ALL_TOURS_LABEL } from '@/lib/i18n/strings/viewAllTours'

export type PopularToursSectionData = {
  enabled?: boolean | null
  title?: string | null
  subtitle?: string | null
  items?: TourListItem[] | null
}

type PopularToursSectionProps = {
  data: PopularToursSectionData | null
  locale?: SiteLocale
}

const DEFAULT_HEADING_CLASS =
  'text-[length:var(--fs-section-title)] font-black uppercase leading-[1.2]'

export default function PopularToursSection({
  data,
  locale = 'tr',
}: PopularToursSectionProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true)
      },
      { threshold: 0.08, rootMargin: '0px 0px 150px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  if (!data?.enabled || !data?.items?.length) return null

  const { title, items } = data
  const localeUpper = locale === 'tr' ? 'tr-TR' : locale === 'de' ? 'de-DE' : 'en-US'
  const titleUpper = (title || 'Popüler Turlar').trim().toLocaleUpperCase(localeUpper)

  return (
    <section
      ref={sectionRef}
      className="w-full bg-[#edfaf7] py-14 transition-all duration-300 ease-out md:py-20"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(10px)',
      }}
      aria-labelledby="popular-tours-heading"
    >
      <div className="mx-auto max-w-[1200px] px-4 min-[1400px]:max-w-[1472px] min-[1400px]:px-20">
        <header className="mb-10 text-center md:mb-12">
          <h2
            id="popular-tours-heading"
            className={DEFAULT_HEADING_CLASS}
            style={{
              fontFamily: 'var(--font-family-title, var(--font-family))',
              fontWeight: 900,
              WebkitTextStroke: '0.4px currentColor',
              color: 'var(--primary, #2168b8)',
            }}
          >
            {titleUpper}
          </h2>
        </header>

        <HomeCardStrip
          label={titleUpper}
          prevLabel={TOUR_ARROW_LABELS[locale].prev}
          nextLabel={TOUR_ARROW_LABELS[locale].next}
          visible={visible}
        >
          {items.map((tour) => (
            <TourCard key={tour._id} tour={tour} locale={locale} />
          ))}
        </HomeCardStrip>

        {/* Referans siteki gibi bölümün altında çerçeveli "Tüm turları görüntüle" */}
        <div className="mt-8 flex justify-center md:mt-10">
          <SectionButton href={withLocalePath(locale, '/turlar')}>{VIEW_ALL_TOURS_LABEL[locale]}</SectionButton>
        </div>
      </div>
    </section>
  )
}
