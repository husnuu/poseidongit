'use client'

import type { YachtInquiryCard as InquiryCardConfig } from '@/lib/yachtTypes'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'
import styles from '@/components/StickyBookingCard.module.css'

function CheckIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      className={styles.checkIcon}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M9.70711 14.2929L19 5L20.4142 6.41421L9.70711 17.1213L4 11.4142L5.41421 10L9.70711 14.2929Z"
        fill="currentColor"
      />
    </svg>
  )
}

interface StickyInquiryCardProps {
  priceLabel?: string
  priceValue: string
  priceMeta?: string | null
  inquiryCard?: InquiryCardConfig | null
  onOpenInquiry: () => void
  locale?: SiteLocale
}

/** Masaüstü yat sidebar — tur StickyBookingCard ile aynı minimal yapı; tarih/misafir modalda. */
export default function StickyInquiryCard({
  priceLabel,
  priceValue,
  priceMeta,
  inquiryCard,
  onOpenInquiry,
  locale = 'tr',
}: StickyInquiryCardProps) {
  const ui = getYachtUi(locale)
  const title = inquiryCard?.title?.trim() || ui.defaultInquiryTitle
  const ctaText = inquiryCard?.ctaText?.trim() || ui.defaultInquiryCta
  const trustBadges =
    inquiryCard?.trustBadges?.length && inquiryCard.trustBadges.length > 0
      ? inquiryCard.trustBadges.slice(0, 3)
      : ui.defaultTrustBullets.slice(0, 3)
  const noteTitle = inquiryCard?.noteTitle?.trim() || ui.defaultNoteTitle
  const noteSubtitle = inquiryCard?.noteSubtitle?.trim() || ui.defaultNoteSubtitle

  // "/ gece" gibi kısa birim eki fiyatın yanında; seçili tarih veya konaklama özeti alt satırda.
  const meta = priceMeta?.trim() || null
  const unit = meta?.startsWith('/') ? meta : null

  return (
    <div className={styles.sidebar}>
      <div className={`${styles.content} ${styles.tourCard}`}>
        <h2 className={styles.title}>{title}</h2>

        <div className={styles.tourPrice}>
          <p className={styles.tourPriceLine}>
            {priceLabel ? `${priceLabel} ` : null}
            <span className={styles.tourPriceValue}>
              {priceValue}
              {unit ? ` ${unit}` : null}
            </span>
          </p>
          {meta && !unit ? <span className={styles.depositLine}>{meta}</span> : null}
        </div>

        <button type="button" className={styles.ctaButton} onClick={onOpenInquiry}>
          {ctaText}
        </button>

        <ul className={`${styles.list} ${styles.listBelow}`}>
          {trustBadges.map((badge, index) => (
            <li key={index} className={styles.listItem}>
              <CheckIcon />
              <span>{badge}</span>
            </li>
          ))}
        </ul>

        <p className={styles.cardNote}>
          <strong>{noteTitle}:</strong> {noteSubtitle}
        </p>
      </div>
    </div>
  )
}
