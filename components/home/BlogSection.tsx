'use client'

import { useRef, useEffect, useState, type CSSProperties } from 'react'
import HomeCardStrip from '@/components/home/HomeCardStrip'
import SectionButton from '@/components/home/SectionButton'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import CompactBlogCard, { type CompactBlogCardPost } from '@/components/blog/CompactBlogCard'

export type BlogPostItem = CompactBlogCardPost & {
  excerpt?: string | null
  publishDate?: string | null
}

export type BlogSectionData = {
  enabled?: boolean | null
  heading?: string | null
  subtitle?: string | null
  posts?: BlogPostItem[] | null
  ctaButton?: { label?: string | null; href?: string | null } | null
}

type BlogSectionProps = {
  data: BlogSectionData | null
  locale?: SiteLocale
  noImageLabel?: string
  /** Başlık override — blog yazısı altındaki "Okumaya devam et" bölümü aynı
      carousel'i kullanıyor. Verilmezse ana sayfadaki sabit başlık. */
  heading?: string
  /** 'home' = ana sayfadaki büyük ortalı mavi başlık + "tüm yazılar" butonu.
      'compact' = blog yazısı altı: sola yaslı, küçük, koyu başlık; CTA yok. */
  variant?: 'home' | 'compact'
}

function seeAllPostsLabel(locale: SiteLocale): string {
  if (locale === 'en') return 'View all posts'
  if (locale === 'de') return 'Alle Artikel ansehen'
  if (locale === 'ru') return 'Посмотреть все публикации'
  return 'Tüm yazıları gör'
}

const ARROW_LABELS: Record<SiteLocale, { prev: string; next: string }> = {
  tr: { prev: 'Önceki yazılar', next: 'Sonraki yazılar' },
  en: { prev: 'Previous posts', next: 'Next posts' },
  de: { prev: 'Vorherige Artikel', next: 'Nächste Artikel' },
  ru: { prev: 'Предыдущие статьи', next: 'Следующие статьи' },
}

const SECTION_TITLE: Record<SiteLocale, string> = {
  tr: 'MAVİ HİKAYELER',
  en: 'FROM OUR LOGBOOK',
  de: 'AUS UNSEREM LOGBUCH',
  ru: 'ИЗ НАШЕГО БОРТОВОГО ЖУРНАЛА',
}

export default function BlogSection({
  data,
  locale = 'tr',
  noImageLabel = 'Görsel yok',
  heading,
  variant = 'home',
}: BlogSectionProps) {
  const compact = variant === 'compact'
  const sectionRef = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true)
      },
      { threshold: 0.08, rootMargin: '0px 0px 150px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  if (!data?.enabled || !data?.posts?.length) return null

  const { subtitle, posts, ctaButton } = data
  const titleUpper = heading?.trim() || SECTION_TITLE[locale]

  // Referanstaki başlık altı spotu; Sanity'de subtitle boş olduğunda
  // /blog sayfasındaki kısa cümleyle aynı metin kullanılıyor.
  // Ana sayfada referanstaki gibi yalnızca başlık; spot Sanity'de girilirse gösterilir.
  const leadText = subtitle?.trim() || ''

  const blogIndexPath = withLocalePath(locale, '/blog')
  const seeAllHref = (ctaButton?.href?.trim() || blogIndexPath) as string
  const seeAllLabel =
    (ctaButton?.label?.trim() || seeAllPostsLabel(locale)) as string

  return (
    <section
      ref={sectionRef}
      /* Ana sayfa: beyaz zemin, ortalı mavi başlık. */
      className={
        compact
          ? 'w-full bg-white pb-10 pt-10 transition-all duration-300 ease-out md:pb-14 md:pt-14'
          : 'w-full bg-white pb-14 pt-14 transition-all duration-300 ease-out md:pb-20 md:pt-20'
      }
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(10px)',
      }}
      aria-labelledby="blog-section-heading"
    >
      <div className={`relative z-10 mx-auto max-w-[1200px] px-4 ${compact ? '' : 'min-[1400px]:max-w-[1472px] min-[1400px]:px-20'}`}>
        <header
          className={
            compact
              ? 'mb-6 text-left md:mb-7'
              : 'mb-8 text-center md:mb-12'
          }
        >
          <div>
            <h2
              id="blog-section-heading"
              className={
                compact
                  ? 'mb-0 text-[length:var(--fs-section-title)] font-extrabold uppercase leading-[1.2] tracking-[0.01em]'
                  : 'm-0 text-[length:var(--fs-section-title)] font-black uppercase leading-[1.2]'
              }
              style={{
                fontFamily: 'var(--font-family-title, var(--font-family))',
                fontWeight: compact ? 800 : 900,
                WebkitTextStroke: compact ? undefined : '0.4px currentColor',
                color: compact ? 'var(--secondary, #131719)' : 'var(--primary, #2168b8)',
              }}
            >
              {titleUpper}
            </h2>
            {leadText ? (
              <p
                className={
                  compact
                    ? 'max-w-2xl text-base font-normal leading-relaxed md:text-lg'
                    : 'mx-auto mt-3 max-w-2xl text-[15px] font-normal leading-relaxed md:text-base'
                }
                style={{ color: 'var(--text-color)' }}
              >
                {leadText}
              </p>
            ) : null}
          </div>

        </header>

        <div style={compact ? ({ '--strip-gutter': '16px' } as CSSProperties) : undefined}>
          <HomeCardStrip
            label={titleUpper}
            prevLabel={ARROW_LABELS[locale].prev}
            nextLabel={ARROW_LABELS[locale].next}
            visible={visible}
            centered={!compact}
          >
            {posts.map((post) => (
              <CompactBlogCard key={post._id} post={post} locale={locale} noImageLabel={noImageLabel} />
            ))}
          </HomeCardStrip>
        </div>

        {/* Referans tasarımda yazı altındaki bölüm kartlarla bitiyor; ayrıca
            sayfa başında zaten "← Blog" bağlantısı var. */}
        <div className={compact ? 'hidden' : 'mt-10 flex justify-center md:mt-12'}>
          <SectionButton href={seeAllHref}>{seeAllLabel}</SectionButton>
        </div>
      </div>
    </section>
  )
}
