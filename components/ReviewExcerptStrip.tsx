'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { ChevronRight, Info, X } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import modalStyles from './home/ReviewModal.module.css'
import ReviewCardExpand from './ReviewCardExpand'
import { AverageStars, GoogleMark, ReviewInitial, Stars } from './ReviewBits'
import reviewStyles from './ReviewsSection.module.css'
import styles from './ReviewExcerptStrip.module.css'

interface ReviewExcerptItem {
  name: string
  description: string
  rating?: number
  /** Sitemiz üzerinden gelen misafir yorumu (Google değil). */
  guest?: boolean
}

interface ReviewExcerptStripProps {
  reviewsSection?: {
    enabled?: boolean
    items?: ReviewExcerptItem[]
    /** Başlık yanındaki puan rozeti için (Sanity reviewsSection). */
    ratingValue?: number
    reviewCount?: number
    sourceLabel?: string
  }
  /** RSC sınırında `tourUi` geçirilemez (fonksiyon alanları var); verilmezse `tr`. */
  locale?: SiteLocale
  /** Tam yorum listesine kaydırmak için — bkz. ReviewsSection'daki #all-reviews çapası. */
  allReviewsHref?: string
}

/** En yüksek puanlı ve en kısa (dolayısıyla alıntıya en uygun) 1-2 yorumu seçer. */
function pickExcerpts(items: ReviewExcerptItem[], max = 2): ReviewExcerptItem[] {
  const withText = items.filter((it) => it.description?.trim())
  const highRated = withText.filter((it) => (it.rating ?? 5) >= 4)
  const pool = highRated.length > 0 ? highRated : withText
  return [...pool]
    .sort((a, b) => (b.rating ?? 5) - (a.rating ?? 5) || a.description.length - b.description.length)
    .slice(0, max)
}

export default function ReviewExcerptStrip({
  reviewsSection,
  locale = 'tr',
  allReviewsHref = '#all-reviews',
}: ReviewExcerptStripProps) {
  const tourUi = getTourPageUi(locale)
  const [infoOpen, setInfoOpen] = useState(false)
  const [openReviewIndex, setOpenReviewIndex] = useState<number | null>(null)
  const [portalEl, setPortalEl] = useState<HTMLDivElement | null>(null)

  // Popup'lar için: ReviewsList.tsx'teki "yorumun tamamını oku" modalıyla
  // aynı mekanik — body'ye eklenen portal konteyneri.
  useEffect(() => {
    const el = document.createElement('div')
    el.className = 'siteFontScope'
    document.body.appendChild(el)
    setPortalEl(el)
    return () => {
      if (el.parentNode) el.parentNode.removeChild(el)
    }
  }, [])

  const anyModalOpen = infoOpen || openReviewIndex !== null

  useEffect(() => {
    if (!anyModalOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInfoOpen(false)
        setOpenReviewIndex(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [anyModalOpen])

  if (!reviewsSection || reviewsSection.enabled === false) return null
  const items = reviewsSection.items || []
  if (items.length === 0) return null

  const excerpts = pickExcerpts(items)
  if (excerpts.length === 0) return null

  const infoModal =
    portalEl && infoOpen
      ? createPortal(
          <div
            className={`${modalStyles.overlay} ${modalStyles.overlayVisible}`}
            onClick={(e) => {
              if (e.target === e.currentTarget) setInfoOpen(false)
            }}
            role="dialog"
            aria-modal
            aria-label={tourUi.reviewExcerptInfoAria}
          >
            <div className={modalStyles.sheet}>
              <div className={modalStyles.sheetHandle} aria-hidden />
              <div className={modalStyles.sheetBody}>
                <div className={modalStyles.topRow}>
                  <div className={modalStyles.reviewerText}>
                    <p className={modalStyles.reviewerName}>{tourUi.reviewExcerptLabel}</p>
                  </div>
                  <button
                    type="button"
                    className={modalStyles.closeBtn}
                    onClick={() => setInfoOpen(false)}
                    aria-label={tourUi.reviewExcerptInfoClose}
                  >
                    <X className="h-5 w-5" aria-hidden />
                  </button>
                </div>
                <p className={modalStyles.fullText}>{tourUi.reviewExcerptInfoText}</p>
              </div>
            </div>
          </div>,
          portalEl
        )
      : null

  const openReview = openReviewIndex != null ? excerpts[openReviewIndex] : null

  const reviewModal =
    portalEl && openReview
      ? createPortal(
          <div
            className={`${modalStyles.overlay} ${modalStyles.overlayVisible}`}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpenReviewIndex(null)
            }}
            role="dialog"
            aria-modal
            aria-label={openReview.name}
          >
            <div className={modalStyles.sheet}>
              <div className={modalStyles.sheetHandle} aria-hidden />
              <div className={modalStyles.sheetBody}>
                <div className={modalStyles.topRow}>
                  <ReviewInitial name={openReview.name} />
                  <div className={modalStyles.reviewerText}>
                    <p className={modalStyles.reviewerName}>{openReview.name.trim()}</p>
                    <span className={modalStyles.dateLabel}>
                      {openReview.guest ? tourUi.reviewExcerptGuestLabel : tourUi.reviewExcerptSourceLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={modalStyles.closeBtn}
                    onClick={() => setOpenReviewIndex(null)}
                    aria-label={tourUi.reviewExcerptInfoClose}
                  >
                    <X className="h-5 w-5" aria-hidden />
                  </button>
                </div>
                <p className={modalStyles.fullText}>{openReview.description.trim()}</p>
              </div>
            </div>
          </div>,
          portalEl
        )
      : null

  const numLocale = locale === 'tr' ? 'tr-TR' : locale === 'de' ? 'de-DE' : locale === 'ru' ? 'ru-RU' : 'en-US'
  const ratingValue = typeof reviewsSection.ratingValue === 'number' && reviewsSection.ratingValue > 0
    ? reviewsSection.ratingValue
    : null
  const ratingFromGoogle = /google/i.test(reviewsSection.sourceLabel ?? '')
  const reviewCount = typeof reviewsSection.reviewCount === 'number' ? reviewsSection.reviewCount : null

  return (
    <section className={styles.wrapper} aria-labelledby="review-excerpt-heading">
      <div className={styles.headerRow}>
        <h2 id="review-excerpt-heading" className={`tourSectionHeading ${styles.label}`}>
          {tourUi.reviewExcerptLabel}
        </h2>
        <button
          type="button"
          className={styles.infoBtn}
          aria-label={tourUi.reviewExcerptInfoAria}
          aria-expanded={infoOpen}
          onClick={() => setInfoOpen(true)}
        >
          <Info className={styles.infoIcon} aria-hidden />
        </button>
      </div>

      {ratingValue != null && (
        <p className={styles.rating}>
          {ratingFromGoogle && <GoogleMark size={18} />}
          <strong>
            {ratingValue.toLocaleString(numLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          </strong>
          <AverageStars value={ratingValue} size={16} />
          {reviewCount != null && (
            <span>
              {reviewCount.toLocaleString(numLocale)} {tourUi.reviewsCountSuffix}
            </span>
          )}
        </p>
      )}

      <div className={`${reviewStyles.list} ${styles.grid}`}>
        {excerpts.map((item, index) => (
          <blockquote key={`${item.name}-${index}`} className={`${reviewStyles.review} ${styles.quote}`}>
            <footer className={reviewStyles.person}>
              <ReviewInitial name={item.name} />
              <span className={reviewStyles.personText}>
                <cite className={reviewStyles.reviewerName}>{item.name.trim()}</cite>
                <span className={reviewStyles.source}>
                  {item.guest ? tourUi.reviewExcerptGuestLabel : tourUi.reviewExcerptSourceLabel}
                </span>
              </span>
              {!item.guest && ratingFromGoogle && <GoogleMark />}
            </footer>
            <div className={reviewStyles.metaRow}>
              <Stars value={item.rating ?? 5} />
            </div>
            <ReviewCardExpand
              text={item.description.trim()}
              readMoreLabel={tourUi.reviewExcerptReadMore}
              onReadMore={() => setOpenReviewIndex(index)}
            />
          </blockquote>
        ))}
      </div>

      <div className={reviewStyles.actions}>
        <Link href={allReviewsHref} className={reviewStyles.action}>
          <span className="more-link-label">{tourUi.reviewExcerptReadAll}</span>
          <ChevronRight className={reviewStyles.actionIcon} aria-hidden />
        </Link>
      </div>

      {infoModal}
      {reviewModal}
    </section>
  )
}
