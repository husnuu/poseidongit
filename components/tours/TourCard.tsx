'use client'

import Link from 'next/link'
import { Clock, Heart, MapPin, Star, Utensils } from 'lucide-react'
import CoverImage from '@/components/ui/CoverImage'
import styles from '@/components/ui/ListingCard.module.css'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { isLunchIncludedTour, LUNCH_INCLUDED_LABEL } from '@/lib/i18n/tourLunchIncluded'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import { SANITY_DISPLAY_IMAGE_PROPS } from '@/lib/sanityImage'
import { computeDiscountedPrice } from '@/lib/tourCardPrice'
import type { TourCategory } from '@/lib/tourCategories'
import { useWishlist } from '@/lib/wishlist/WishlistContext'

export type TourCardDiscount = {
  enabled?: boolean | null
  /** Örn. 15 → "%15 İndirim", fiyat kartta %15 düşürülmüş gösterilir. */
  percentage?: number | null
}

export type TourListItem = {
  _id: string
  title: string | null
  slug: string | null
  shortDescription?: string | null
  coverImageUrl?: string | null
  coverImageAlt?: string | null
  departureLabel?: string | null
  durationLabel?: string | null
  rating?: number | null
  reviewCount?: number | null
  reviewsUrl?: string | null
  priceFrom?: number | null
  /** Özel tur: priceFrom grup fiyatıdır — "Kişi başı" yerine "Grup fiyatı" yazılır. */
  privateTour?: boolean | null
  /** Özel turda tekne fiyatları farklı: priceFrom en ucuz tekne — "Başlangıç fiyatı" yazılır. */
  privateTourPriceFrom?: boolean | null
  /** Turlar sayfası filtresi (bkz. lib/tourCategories.ts). */
  category?: TourCategory | null
  isPopular?: boolean | null
  /** Sanity'de "İndirim Rozeti" alanı — sadece kart görünümünü etkiler. */
  cardDiscount?: TourCardDiscount | null
}

const DISCOUNT_BADGE_LABEL: Record<SiteLocale, (percentage: number) => string> = {
  tr: (p) => `-%${p} İndirim`,
  en: (p) => `-${p}% Off`,
  de: (p) => `-${p}% Rabatt`,
  ru: (p) => `-${p}% Скидка`,
}

const PER_PERSON_LABEL: Record<SiteLocale, string> = {
  tr: 'Kişi başı',
  en: 'Per person',
  de: 'Pro Person',
  ru: 'За человека',
}

const GROUP_PRICE_LABEL: Record<SiteLocale, string> = {
  tr: 'Grup fiyatı',
  en: 'Group price',
  de: 'Gruppenpreis',
  ru: 'Цена за группу',
}

const FAVORITE_LABEL: Record<SiteLocale, string> = {
  tr: 'Favorilere ekle',
  en: 'Add to favorites',
  de: 'Zu Favoriten hinzufügen',
  ru: 'Добавить в избранное',
}

const FROM_LABEL: Record<SiteLocale, string> = { tr: 'Başlangıç', en: 'From', de: 'Ab', ru: 'От' }
const VIEW_LABEL: Record<SiteLocale, string> = { tr: 'Turu görüntüle', en: 'View tour', de: 'Tour ansehen', ru: 'Смотреть тур' }

const POPULAR_LABEL: Record<SiteLocale, string> = {
  tr: 'En çok tercih edilen',
  en: 'Most popular',
  de: 'Am beliebtesten',
  ru: 'Популярно',
}

/** Tur kartı: ana sayfa, turlar, koylar, iletişim ve detay sayfalarının alt bölümleri. */
export default function TourCard({ tour, locale = 'tr' }: { tour: TourListItem; locale?: SiteLocale }) {
  const ui = getTourPageUi(locale)
  const { isSaved, toggle } = useWishlist()
  const href = tour.slug ? withLocalePath(locale, `/tur/${tour.slug}`) : null
  const title = tour.title?.trim() || ui.tourCardCoverAltFallback
  const description = tour.shortDescription?.trim()
  const saved = isSaved(tour._id)

  const discountPercent = tour.cardDiscount?.enabled ? tour.cardDiscount.percentage || null : null
  const hasDiscount = discountPercent != null && tour.priceFrom != null
  const formatPrice = (price: number) => `${price.toLocaleString(ui.numberLocale)} ₺`
  const fullPrice = tour.priceFrom != null ? formatPrice(tour.priceFrom) : null
  const price = hasDiscount ? formatPrice(computeDiscountedPrice(tour.priceFrom!, discountPercent)) : fullPrice

  const rating = tour.rating ?? 0
  const reviewCount = tour.reviewCount ?? 0
  const reviewsText = reviewCount > 0 ? ui.tourCardReviews(reviewCount) : ui.tourCardRatingPoints(rating)
  const ratingContent = (
    <>
      <Star aria-hidden />
      {rating > 0 && rating.toFixed(1)}
      {reviewCount > 0 && <span className={styles.ratingCount}>({reviewCount})</span>}
    </>
  )

  const line = { strokeWidth: 1.75, 'aria-hidden': true } as const
  const rows = [
    tour.durationLabel && { icon: <Clock {...line} />, text: `${ui.tourCardDurationPrefix}${tour.durationLabel}` },
    tour.departureLabel && { icon: <MapPin {...line} />, text: `${ui.tourCardDeparturePrefix}${tour.departureLabel}` },
    isLunchIncludedTour(tour._id) && { icon: <Utensils {...line} />, text: LUNCH_INCLUDED_LABEL[locale] },
  ].filter((row) => !!row)

  return (
    <article className={`group ${styles.card} ${styles.tour}`}>
      <div className={styles.media}>
        {tour.coverImageUrl ? (
          <CoverImage
            src={tour.coverImageUrl}
            alt={tour.coverImageAlt || title}
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            {...SANITY_DISPLAY_IMAGE_PROPS}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
            {ui.tourCardNoImage}
          </div>
        )}
        <div className={styles.badges}>
          {tour.isPopular && <span className={`${styles.badge} ${styles.badgeFeatured}`}>{POPULAR_LABEL[locale]}</span>}
          {hasDiscount && (
            <span className={`${styles.badge} ${styles.badgeDiscount}`}>
              {DISCOUNT_BADGE_LABEL[locale](discountPercent)}
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label={`${FAVORITE_LABEL[locale]}: ${title}`}
          aria-pressed={saved}
          onClick={() =>
            toggle({
              id: tour._id,
              type: 'tour',
              title,
              imageUrl: tour.coverImageUrl,
              priceLabel: price,
              href: href ?? '#',
            })
          }
          className={`${styles.heart} ${saved ? styles.heartSaved : ''}`}
        >
          <Heart strokeWidth={2} fill={saved ? 'currentColor' : 'none'} aria-hidden />
        </button>
      </div>

      <div className={styles.body}>
        <div className={styles.titleRow}>
          <h3 className={`${styles.title} ${styles.titleClamp}`}>
            {/* Bağlantı kartın tamamını kaplar (::after). */}
            {href ? (
              <Link href={href} className={styles.link}>
                {title}
              </Link>
            ) : (
              title
            )}
          </h3>
          {(rating > 0 || reviewCount > 0) &&
            (tour.reviewsUrl ? (
              <button
                type="button"
                onClick={() => window.open(tour.reviewsUrl!, '_blank', 'noopener,noreferrer')}
                title={ui.tourCardGoogleReviewsTitle}
                aria-label={`${reviewsText} — ${ui.tourCardGoogleReviewsTitle}`}
                className={`${styles.rating} ${styles.ratingButton}`}
              >
                {ratingContent}
              </button>
            ) : (
              <span className={styles.rating}>{ratingContent}</span>
            ))}
        </div>
        {description && <p className={styles.description}>{description}</p>}

        {rows.length > 0 && (
          <ul className={styles.specs}>
            {rows.map(({ icon, text }) => (
              <li key={text}>
                {icon}
                <span>{text}</span>
              </li>
            ))}
          </ul>
        )}

        <div className={styles.footer}>
          {price ? (
            <p className={styles.price}>
              {tour.privateTourPriceFrom && <span className={styles.priceLabel}>{FROM_LABEL[locale]}</span>}
              {hasDiscount && <span className={styles.priceOld}>{fullPrice}</span>}
              <span className={`${styles.priceValue} ${hasDiscount ? styles.priceDiscounted : ''}`}>{price}</span>
              <span className={styles.priceUnit}>
                {(tour.privateTour ? GROUP_PRICE_LABEL : PER_PERSON_LABEL)[locale]}
              </span>
            </p>
          ) : (
            <span />
          )}
          <span className={styles.cta} aria-hidden>
            {VIEW_LABEL[locale]}
          </span>
        </div>
      </div>
    </article>
  )
}
