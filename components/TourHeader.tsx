'use client'

import { useMemo } from 'react'
import { CalendarCheck2, Clock, MapPin, Smartphone, ThumbsUp, Users, Utensils, Zap, type LucideIcon } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import { resolveTourRatingLabel } from '@/lib/i18n/ratingLabels'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import { LUNCH_INCLUDED_LABEL } from '@/lib/i18n/tourLunchIncluded'
import DemandNotice from '@/components/booking/DemandNotice'
import type { TourHeaderFacts } from '@/lib/tourHeaderFacts'
import FactLink from '@/components/FactLink'
import styles from './TourHeader.module.css'

/** Tur kartlarındaki (TourCard.tsx) yıldız ikonuyla birebir aynı şekil/renk. */
function StarIcon({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden
      focusable="false"
    >
      <path d="M12 2.5l2.9 6.14 6.6.63-5 4.53 1.46 6.7L12 17.1l-5.96 3.4 1.46-6.7-5-4.53 6.6-.63L12 2.5z" />
    </svg>
  )
}

function Fact({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div className={styles.metaItem}>
      <Icon className={styles.metaIcon} strokeWidth={1.75} aria-hidden />
      <span className={styles.metaText}>{children}</span>
    </div>
  )
}

export interface TourHeaderProps {
  title: string
  ratingLabel?: string | null
  score?: number | null
  reviewCount?: number | null
  reviewsUrl?: string | null
  durationText?: string | null
  meetingLocation?: string | null
  locale: SiteLocale
  /** Yalnızca popüler turda "talepler yoğun" şeridi gösterilir. */
  highDemand?: boolean
  /** "Öğle yemeği dahil" satırı (bkz. lib/i18n/tourLunchIncluded.ts). */
  lunchIncluded?: boolean
  /** Grup tipi, iptal ve buluşma noktası (bkz. lib/tourHeaderFacts.ts). */
  facts?: TourHeaderFacts
}

export function TourHeader({
  title,
  ratingLabel,
  score,
  reviewCount,
  reviewsUrl,
  durationText,
  meetingLocation,
  locale,
  highDemand = false,
  lunchIncluded = false,
  facts,
}: TourHeaderProps) {
  const tourUi = useMemo(() => getTourPageUi(locale), [locale])
  const displayRatingLabel = resolveTourRatingLabel(
    ratingLabel,
    locale,
    tourUi.defaultRatingLabel
  )

  const reviewHref   = reviewsUrl?.startsWith('http') ? reviewsUrl : '#all-reviews'
  const reviewTarget = reviewsUrl?.startsWith('http') ? '_blank' : undefined
  const reviewRel    = reviewsUrl?.startsWith('http') ? 'noopener noreferrer' : undefined

  return (
    <header className={styles.header}>
      <h1 className={styles.title}>
        {/* Tire önceki kelimeye bağlı: alt satır tireyle başlamasın. */}
        <span className={styles.titlePrimary}>{title.replace(/\s+([–—-])\s+/g, '\u00a0$1 ')}</span>
      </h1>

      <div>

        {/* ── Satır 1: puan + daireler + yorum sayısı ── */}
        {(ratingLabel || score != null || reviewCount != null) && (
          <div className={styles.metaItem}>
            <ThumbsUp className={styles.metaIcon} strokeWidth={1.75} aria-hidden />
            <span className={`${styles.metaText} ${styles.ratingLabel}`}>
              {displayRatingLabel}
            </span>
            {score != null && (
              <span className={styles.ratingStarGroup}>
                <StarIcon className={styles.ratingStar} />
                <span className={styles.ratingScore}>{score.toFixed(1)}</span>
              </span>
            )}
            {reviewCount != null && (
              <a
                href={reviewHref}
                target={reviewTarget}
                rel={reviewRel}
                className={styles.reviewsLink}
              >
                {reviewCount.toLocaleString(tourUi.numberLocale)} {tourUi.reviewsCountSuffix}
              </a>
            )}
          </div>
        )}

        <div className={styles.facts}>
          {durationText && <Fact icon={Clock}>{durationText}</Fact>}
          {meetingLocation && (
            <Fact icon={MapPin}>
              {facts?.meetingHref ? (
                <FactLink href={facts.meetingHref} text={`${tourUi.departureMetaLabel} ${meetingLocation}`} />
              ) : (
                <>
                  {tourUi.departureMetaLabel} {meetingLocation}
                </>
              )}
            </Fact>
          )}
          {facts?.groupKind && (
            <Fact icon={Users}>
              {facts.groupKind === 'private' ? tourUi.headerPrivateTour : tourUi.headerGroupTour}
            </Fact>
          )}
          {lunchIncluded && <Fact icon={Utensils}>{LUNCH_INCLUDED_LABEL[locale]}</Fact>}
          {facts?.cancellationText && <Fact icon={CalendarCheck2}>{facts.cancellationText}</Fact>}
          {/* Özel turlar talep usulü: onayı ekip verir, "anında onay" yazılmaz. */}
          {facts?.groupKind !== 'private' && <Fact icon={Zap}>{tourUi.headerInstantConfirmation}</Fact>}
          <Fact icon={Smartphone}>{tourUi.headerMobileTicket}</Fact>
        </div>

        {/* ── Son satır (yalnızca mobil): yoğun talep — masaüstünde bu bilgi
            sidebar kartında (DemandNotice card). Mobilde ayrı bir kutu fazla
            yer kaplayıp hantal duruyordu; meta satırlarının devamı gibi tek
            satırlık şerit. lg:hidden dış sarmalayıcıda: .metaItem modülden
            display:flex aldığı için aynı elemandaki lg:hidden ezilirdi. ── */}
        {highDemand && (
          <div className="mt-2 lg:hidden">
            <div className={styles.metaItem}>
              <DemandNotice variant="compact" locale={locale} />
            </div>
          </div>
        )}

      </div>
    </header>
  )
}
