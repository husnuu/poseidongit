'use client'

import { useRef, useEffect, useState } from 'react'
import Link from 'next/link'
import HomeCardStrip from '@/components/home/HomeCardStrip'
import HomePopularYachtCard, { type HomePopularYachtCardData } from '@/components/home/HomePopularYachtCard'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { getYachtUi } from '@/lib/i18n/yachtUi'

export type PopularYachtsSectionData = {
  enabled?: boolean | null
  title?: string | null
  subtitle?: string | null
  ctaButton?: { label?: string | null; href?: string | null } | null
  items?: HomePopularYachtCardData[] | null
}

type PopularYachtsSectionProps = {
  data: PopularYachtsSectionData | null
  locale?: SiteLocale
}

function defaultTitleFallback(locale: SiteLocale): string {
  if (locale === 'en') return 'Our most popular yachts'
  if (locale === 'de') return 'Unsere beliebtesten Yachten'
  if (locale === 'ru') return 'Наши самые популярные яхты'
  return 'En popüler tekneler'
}

function defaultCtaLabel(locale: SiteLocale): string {
  if (locale === 'en') return 'See all yachts'
  if (locale === 'de') return 'Alle Boote ansehen'
  if (locale === 'ru') return 'Смотреть все яхты'
  return 'Tüm tekneleri gör'
}

export default function PopularYachtsSection({ data, locale = 'tr' }: PopularYachtsSectionProps) {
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

  const { title, subtitle, items, ctaButton } = data
  const titleUpper = (title || defaultTitleFallback(locale)).toUpperCase().trim()
  const ctaLabel = ctaButton?.label?.trim() || defaultCtaLabel(locale)
  const ctaHref = ctaButton?.href?.trim()
    ? ctaButton.href
    : withLocalePath(locale, '/yat-kiralama')

  return (
    <section
      ref={sectionRef}
      className="w-full transition-all duration-300 ease-out bg-[#edfaf7] py-14 md:py-20"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(10px)',
      }}
      aria-labelledby="popular-yachts-heading"
    >
      <div className="mx-auto max-w-[1200px] px-4">
        <header className="mb-10 text-center md:mb-12">
          <h2
            id="popular-yachts-heading"
            className="text-[length:var(--fs-section-title)] font-black uppercase leading-[1.2] mb-3"
            style={{
              fontFamily: 'var(--font-family-title, var(--font-family))',
              fontWeight: 900,
              WebkitTextStroke: '0.4px currentColor',
              color: 'var(--primary, #2168b8)',
            }}
          >
            {titleUpper}
          </h2>
          {subtitle ? (
            <p
              className="mx-auto max-w-3xl text-sm font-normal leading-relaxed md:text-base"
              style={{ color: 'var(--text-color)' }}
            >
              {subtitle}
            </p>
          ) : null}
        </header>

        <HomeCardStrip
          label={titleUpper}
          prevLabel={getYachtUi(locale).relatedYachtsPrev}
          nextLabel={getYachtUi(locale).relatedYachtsNext}
          visible={visible}
        >
          {items.map((yacht) => (
            <HomePopularYachtCard key={yacht._id} yacht={yacht} locale={locale} />
          ))}
        </HomeCardStrip>

        {ctaLabel && ctaHref ? (
          <p className="mt-8 text-center md:mt-10">
            <Link
              href={ctaHref}
              className="inline-flex min-h-[48px] items-center justify-center rounded-lg border-2 bg-white px-8 py-3 text-[14px] font-extrabold uppercase tracking-wide shadow-sm transition duration-200 hover:scale-105 hover:bg-[var(--primary)]/[0.06] sm:text-[15px]"
              style={{ borderColor: 'var(--primary, #2168b8)', color: 'var(--primary, #2168b8)' }}
            >
              {ctaLabel}
            </Link>
          </p>
        ) : null}
      </div>
    </section>
  )
}
