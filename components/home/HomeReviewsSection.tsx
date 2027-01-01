'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import InstagramModern from '@/components/icons/InstagramModern'
import { GoogleMark, Stars } from '@/components/ReviewBits'
import modalStyles from './ReviewModal.module.css'
import styles from './HomeReviews.module.css'

export type HomeReviewItem = {
  id: string
  name: string
  description: string
  /** Çeviri öncesi orijinal (Türkçe) metin — sadece gerçekten çevrilmişse dolu. */
  originalDescription?: string | null
  rating: number
  avatarUrl?: string | null
  avatarLqip?: string | null
  tourTitle: string
  tourSlug: string
}

export type HomeReviewsSectionData = {
  enabled?: boolean | null
  items: HomeReviewItem[]
  avgRating: number
  totalCount: number
  googleReviewsUrl?: string | null
  instagramUrl?: string | null
  /** Opsiyonel, Sanity'de (siteFooter > social > Instagram) manuel girilir — ör. "15.2K". */
  instagramFollowerCount?: string | null
}

type HomeReviewsSectionProps = {
  data: HomeReviewsSectionData | null
  locale?: SiteLocale
}

const HEADING: Record<SiteLocale, string> = {
  tr: 'SİZDEN GELENLER',
  en: 'FROM OUR GUESTS',
  de: 'VON UNSEREN GÄSTEN',
  ru: 'ОТ НАШИХ ГОСТЕЙ',
}

const SUBTEXT: Record<SiteLocale, (count: string, rating: string) => string> = {
  tr: (count, rating) => `${count}+ doğrulanmış misafir tarafından ${rating} / 5.0 puan`,
  en: (count, rating) => `Rated ${rating} / 5.0 by ${count}+ verified guests`,
  de: (count, rating) => `Bewertet mit ${rating} / 5.0 von über ${count} verifizierten Gästen`,
  ru: (count, rating) => `Оценка ${rating} / 5.0 от более чем ${count} проверенных гостей`,
}

const GOOGLE_LABEL: Record<SiteLocale, (count: string) => string> = {
  tr: (count) => `Google Yorumları (+${count})`,
  en: (count) => `Google Reviews (+${count})`,
  de: (count) => `Google-Bewertungen (+${count})`,
  ru: (count) => `Отзывы Google (+${count})`,
}

const INSTAGRAM_LABEL: Record<SiteLocale, (count: string) => string> = {
  tr: (count) => `Instagram Takipçi (+${count})`,
  en: (count) => `Instagram Followers (+${count})`,
  de: (count) => `Instagram-Follower (+${count})`,
  ru: (count) => `Подписчики в Instagram (+${count})`,
}

const INSTAGRAM_FOLLOW_LABEL: Record<SiteLocale, string> = {
  tr: "Instagram'da Takip Et",
  en: 'Follow on Instagram',
  de: 'Auf Instagram folgen',
  ru: 'Подписаться в Instagram',
}

const TRANSLATED_FROM_LABEL: Record<SiteLocale, string> = {
  tr: '',
  en: 'Translated from Turkish',
  de: 'Aus dem Türkischen übersetzt',
  ru: 'Перевод с турецкого',
}

const SHOW_ORIGINAL_LABEL: Record<SiteLocale, string> = {
  tr: '',
  en: 'Show original',
  de: 'Original anzeigen',
  ru: 'Показать оригинал',
}

const SHOW_TRANSLATION_LABEL: Record<SiteLocale, string> = {
  tr: '',
  en: 'Show translation',
  de: 'Übersetzung anzeigen',
  ru: 'Показать перевод',
}

const READ_FULL_LABEL: Record<SiteLocale, string> = {
  tr: 'Yorumun tamamını oku',
  en: 'Read the full review',
  de: 'Ganze Bewertung lesen',
  ru: 'Читать отзыв полностью',
}

const CLOSE_LABEL: Record<SiteLocale, string> = {
  tr: 'Kapat',
  en: 'Close',
  de: 'Schließen',
  ru: 'Закрыть',
}

const ARROW_LABELS: Record<SiteLocale, { prev: string; next: string }> = {
  tr: { prev: 'Önceki yorumlar', next: 'Sonraki yorumlar' },
  en: { prev: 'Previous reviews', next: 'Next reviews' },
  de: { prev: 'Vorherige Bewertungen', next: 'Nächste Bewertungen' },
  ru: { prev: 'Предыдущие отзывы', next: 'Следующие отзывы' },
}

/** Profil fotoğrafı yoksa baş harf dairesi; isimden seçilir, aynı kişi hep aynı rengi alır. */
const AVATAR_COLORS = ['#7b1fa2', '#00796b', '#c2185b', '#5d4037', '#1565c0', '#e65100', '#455a64']

function avatarColor(name: string): string {
  const sum = Array.from(name.trim()).reduce((n, ch) => n + (ch.codePointAt(0) ?? 0), 0)
  return AVATAR_COLORS[sum % AVATAR_COLORS.length]
}

function Avatar({ review }: { review: HomeReviewItem }) {
  if (review.avatarUrl) {
    return (
      <Image
        src={review.avatarUrl}
        alt=""
        width={40}
        height={40}
        className={styles.avatar}
        placeholder={review.avatarLqip ? 'blur' : 'empty'}
        blurDataURL={review.avatarLqip ?? undefined}
      />
    )
  }
  return (
    <span className={styles.avatar} style={{ background: avatarColor(review.name) }} aria-hidden>
      {(review.name.trim() || '?').charAt(0).toLocaleUpperCase('tr-TR')}
    </span>
  )
}

const EXCERPT_CHARS = 150

/** Karttaki kısa metin (kelime ortasından kesilmez) ve popup'ta koyu gösterilen devamı. */
function splitReview(text: string): { excerpt: string; rest: string } {
  const clean = text.trim()
  const chars = Array.from(clean)
  if (chars.length <= EXCERPT_CHARS + 20) return { excerpt: clean, rest: '' }
  const excerpt = chars.slice(0, EXCERPT_CHARS).join('').replace(/\s+\S*$/, '')
  return { excerpt, rest: clean.slice(excerpt.length) }
}

export default function HomeReviewsSection({ data, locale = 'tr' }: HomeReviewsSectionProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [atEnd, setAtEnd] = useState(false)
  const [revealedOriginal, setRevealedOriginal] = useState<ReadonlySet<string>>(() => new Set())
  const [openReviewId, setOpenReviewId] = useState<string | null>(null)
  const [portalEl, setPortalEl] = useState<HTMLElement | null>(null)

  const toggleOriginal = (id: string) => {
    setRevealedOriginal((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  useEffect(() => {
    const el = document.createElement('div')
    el.id = 'home-review-portal'
    el.className = 'siteFontScope'
    document.body.appendChild(el)
    setPortalEl(el)
    return () => {
      if (el.parentNode) el.parentNode.removeChild(el)
    }
  }, [])

  useEffect(() => {
    if (!openReviewId) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenReviewId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [openReviewId])

  if (!data?.enabled || !data.items?.length) return null

  const { items, avgRating, totalCount, googleReviewsUrl, instagramUrl, instagramFollowerCount } = data
  const numLocale = locale === 'de' ? 'de-DE' : locale === 'en' ? 'en-US' : 'tr-TR'

  /** İki kart arasındaki kaydırma adımı (kart genişliği + boşluk). */
  const cardStep = (el: HTMLDivElement): number => {
    const [first, second] = Array.from(el.children) as HTMLElement[]
    return second ? second.offsetLeft - first.offsetLeft : first?.offsetWidth ?? 1
  }

  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4
    setAtEnd(end)
    setActiveIndex(end ? items.length - 1 : Math.round(el.scrollLeft / cardStep(el)))
  }

  const scrollByCard = (dir: 1 | -1) => {
    const el = scrollRef.current
    el?.scrollBy({ left: dir * cardStep(el), behavior: 'smooth' })
  }

  const shownText = (review: HomeReviewItem) =>
    revealedOriginal.has(review.id) && review.originalDescription ? review.originalDescription : review.description

  const translationToggle = (review: HomeReviewItem, className: string) =>
    review.originalDescription ? (
      <p className={className}>
        {TRANSLATED_FROM_LABEL[locale]} ·{' '}
        <button type="button" onClick={() => toggleOriginal(review.id)}>
          {revealedOriginal.has(review.id) ? SHOW_TRANSLATION_LABEL[locale] : SHOW_ORIGINAL_LABEL[locale]}
        </button>
      </p>
    ) : null

  const openReview = openReviewId ? items.find((r) => r.id === openReviewId) ?? null : null
  const openText = openReview ? splitReview(shownText(openReview)) : null

  const modal =
    portalEl && openReview && openText
      ? createPortal(
          <div
            className={`${modalStyles.overlay} ${modalStyles.overlayVisible}`}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpenReviewId(null)
            }}
            role="dialog"
            aria-modal
            aria-label={openReview.name}
          >
            <div className={modalStyles.sheet}>
              <div className={modalStyles.sheetHandle} aria-hidden />
              <div className={modalStyles.sheetBody}>
                <div className={modalStyles.topRow}>
                  <Avatar review={openReview} />
                  <div className={modalStyles.reviewerText}>
                    <p className={modalStyles.reviewerName}>{openReview.name.trim()}</p>
                    <span className={styles.popupStars}>
                      <Stars value={openReview.rating} size={20} />
                    </span>
                    <span className={modalStyles.dateLabel}>{openReview.tourTitle}</span>
                  </div>
                  <button
                    type="button"
                    className={modalStyles.closeBtn}
                    onClick={() => setOpenReviewId(null)}
                    aria-label={CLOSE_LABEL[locale]}
                  >
                    <X className="h-5 w-5" aria-hidden />
                  </button>
                </div>

                <p className={modalStyles.fullText}>
                  {openText.rest ? <span className={styles.alreadyRead}>{openText.excerpt}</span> : openText.excerpt}
                  {openText.rest}
                </p>

                {translationToggle(openReview, modalStyles.translatedRow)}
              </div>
            </div>
          </div>,
          portalEl
        )
      : null

  return (
    <>
      <section className={styles.section} aria-labelledby="home-reviews-heading">
        <div className={styles.container}>
          <header className={styles.header}>
            <h2
              id="home-reviews-heading"
              className="text-[length:var(--fs-section-title)] font-black uppercase leading-[1.2]"
              style={{ fontFamily: 'var(--font-family-title, var(--font-family))', color: 'var(--secondary, #131719)', WebkitTextStroke: '0.4px currentColor' }}
            >
              {HEADING[locale]}
            </h2>
            <div className={styles.headerStars}>
              <Stars value={avgRating} size={30} />
            </div>
            <p className={styles.summary}>
              {SUBTEXT[locale](totalCount.toLocaleString(numLocale), avgRating.toFixed(1))}
            </p>
            {(googleReviewsUrl || instagramUrl) && (
              <div className={styles.buttons}>
                {googleReviewsUrl && (
                  <a href={googleReviewsUrl} target="_blank" rel="noopener noreferrer" className={styles.button}>
                    <GoogleMark size={22} />
                    {GOOGLE_LABEL[locale](totalCount.toLocaleString(numLocale))}
                  </a>
                )}
                {instagramUrl && (
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${styles.button} ${styles.buttonDark}`}
                  >
                    <InstagramModern className={styles.instagramIcon} />
                    {instagramFollowerCount
                      ? INSTAGRAM_LABEL[locale](instagramFollowerCount)
                      : INSTAGRAM_FOLLOW_LABEL[locale]}
                  </a>
                )}
              </div>
            )}
          </header>

          <div className={styles.carousel}>
            <div ref={scrollRef} onScroll={onScroll} className={styles.track}>
              {items.map((review) => {
                const { excerpt, rest } = splitReview(shownText(review))
                return (
                  <article key={review.id} className={styles.card}>
                    <div className={styles.cardTop}>
                      <Stars value={review.rating} size={22} />
                      <span className={styles.googleBadge} role="img" aria-label="Google">
                        <GoogleMark size={20} />
                      </span>
                    </div>

                    <div className={styles.cardBody}>
                      <p className={styles.quote}>
                        “{rest ? `${excerpt.replace(/[\s,.;:!–-]+$/, '')}...` : excerpt}”
                      </p>
                      {rest && (
                        <button type="button" onClick={() => setOpenReviewId(review.id)} className={styles.readMore}>
                          {READ_FULL_LABEL[locale]}
                          <ArrowRight aria-hidden />
                        </button>
                      )}
                      {translationToggle(review, styles.translated)}
                    </div>

                    <div className={styles.person}>
                      <Avatar review={review} />
                      <div className={styles.personText}>
                        <p className={styles.name}>{review.name.trim()}</p>
                        <Link href={withLocalePath(locale, `/tur/${review.tourSlug}`)} className={styles.tour}>
                          {review.tourTitle}
                        </Link>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label={ARROW_LABELS[locale].prev}
              className={`${styles.arrow} ${styles.arrowPrev} ${activeIndex > 0 ? styles.arrowVisible : ''}`}
            >
              <ChevronLeft className="h-6 w-6" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label={ARROW_LABELS[locale].next}
              className={`${styles.arrow} ${styles.arrowNext} ${atEnd || items.length < 4 ? '' : styles.arrowVisible}`}
            >
              <ChevronRight className="h-6 w-6" aria-hidden />
            </button>
          </div>

          {items.length > 1 && (
            <div className={styles.dots} aria-hidden>
              {items.map((review, i) => (
                <span key={review.id} className={`${styles.dot} ${i === activeIndex ? styles.dotActive : ''}`} />
              ))}
            </div>
          )}
        </div>
      </section>
      {modal}
    </>
  )
}
