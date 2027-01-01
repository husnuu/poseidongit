'use client'

import CoverImage from '@/components/ui/CoverImage'
import Link from 'next/link'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { BedDouble, Calendar, Heart, Info, Ruler, Star, Users, Zap } from 'lucide-react'
import { getYachtUi } from '@/lib/i18n/yachtUi'
import { yachtTypeLabel, type YachtSpecifications } from '@/lib/yachtTypes'
import { formatYachtMobileOvernightTotal } from '@/lib/yachtFormat'
import { useWishlist } from '@/lib/wishlist/WishlistContext'
import styles from '@/components/ui/ListingCard.module.css'

export type HomePopularYachtCardData = {
  _id: string
  name: string
  slug: string | null
  locationTitle?: string | null
  locationSlug?: string | null
  marina?: string | null
  coverImageUrl?: string | null
  coverImageAlt?: string | null
  yachtType?: string | null
  badges?: string[] | null
  included?: string[] | null
  specifications?: YachtSpecifications | null
  sailingLicenceRequired?: string | null
  isFeatured?: boolean | null
  rating?: number | null
  reviewCount?: number | null
  priceFrom?: number | null
  overnightTotalPrice?: number | null
  overnightNightPricing?: { price?: number | null }[] | null
  currency?: string | null
  dailyRentalEnabled?: boolean | null
  overnightRentalEnabled?: boolean | null
}

function detailHref(y: HomePopularYachtCardData, locale: SiteLocale = 'tr'): string | null {
  if (!y.slug) return null
  const path = y.locationSlug ? `/yat-kiralama/${y.locationSlug}/${y.slug}` : `/yat-kiralama/${y.slug}`
  return withLocalePath(locale, path)
}

const FROM_LABEL: Record<SiteLocale, string> = { tr: 'Başlangıç', en: 'From', de: 'Ab', ru: 'От' }

const FAVORITE_LABEL: Record<SiteLocale, string> = {
  tr: 'Favorilere ekle',
  en: 'Add to favorites',
  de: 'Zu Favoriten hinzufügen',
  ru: 'Добавить в избранное',
}

const FEATURED_LABEL: Record<SiteLocale, string> = {
  tr: 'Öne çıkan',
  en: 'Featured',
  de: 'Empfohlen',
  ru: 'Рекомендуем',
}

/** Görselin sol üstündeki rozet (referans: şimşek ikonu + büyük harf metin). */
const INSTANT_LABEL: Record<SiteLocale, string> = {
  tr: 'Anında Rezervasyon',
  en: 'Instant Booking',
  de: 'Sofort buchen',
  ru: 'Мгновенное бронирование',
}

const PER_DAY_LABEL: Record<SiteLocale, string> = { tr: 'Günlük', en: 'Per day', de: 'Pro Tag', ru: 'В день' }
const OVERNIGHT_LABEL: Record<SiteLocale, string> = { tr: 'Konaklamalı', en: 'Overnight', de: 'Übernachtung', ru: 'С ночёвкой' }

const GUEST_CAPACITY_LABEL: Record<SiteLocale, string> = {
  tr: 'Yolcu Kapasitesi',
  en: 'Guest capacity',
  de: 'Gästekapazität',
  ru: 'Вместимость гостей',
}
const BUILT_YEAR_LABEL: Record<SiteLocale, string> = { tr: 'Yapım Yılı', en: 'Built year', de: 'Baujahr', ru: 'Год постройки' }
const CABINS_LABEL: Record<SiteLocale, string> = { tr: 'Kabin', en: 'Cabins', de: 'Kabinen', ru: 'Каюты' }
const LENGTH_LABEL: Record<SiteLocale, string> = { tr: 'Uzunluk', en: 'Length', de: 'Länge', ru: 'Длина' }

function CaptainHatIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false">
      <path d="M1.3 13.4C.2 12.9.2 11.8 2.2 11c2.3-.8 4.4-.9 6.5-1.8C11.5 8 15 4.1 19 4.1c2 .2 3.3 1.9 2.6 3.8-.4 1.1-1.3 1.9-1.3 3-5.3 2.3-12.3 2.6-19 2.5z" />
      <path d="M1.8 15.2c6.2 1 13.2 1 18.4-1.6" fill="none" stroke="currentColor" strokeWidth="0.9" />
      <path d="M12.2 17.1c2.8-.1 5.8-.8 8.2-2.1 1.1.4 2.6 1.8 3.2 2.7-1.6 1.9-3.6 2.3-5.1 2.2-2.5-.1-4.7-1.1-6.3-2.8z" />
    </svg>
  )
}

function specRows(spec: YachtSpecifications | null | undefined, locale: SiteLocale) {
  const line = { strokeWidth: 1.75, 'aria-hidden': true } as const
  // Sanity'de uzunluk "18" ya da "24 metre" yazılabiliyor; kartta hep "18m".
  const length = spec?.length?.trim().replace(/\s*(?:metre|meter|mt|m)\.?$/i, '')
  return [
    { icon: <Users {...line} />, label: GUEST_CAPACITY_LABEL[locale], value: spec?.capacity },
    { icon: <Calendar {...line} />, label: BUILT_YEAR_LABEL[locale], value: spec?.buildYear },
    { icon: <BedDouble {...line} />, label: CABINS_LABEL[locale], value: spec?.cabins },
    { icon: <Ruler {...line} />, label: LENGTH_LABEL[locale], value: length ? `${length}m` : null },
    { icon: <CaptainHatIcon />, label: getYachtUi(locale).specCrew, value: spec?.crew?.trim() },
  ].filter((row) => row.value != null && row.value !== '')
}

/** Yat kartı: ana sayfa, yat listesi ve yat detayındaki benzer tekneler. */
export default function HomePopularYachtCard({
  yacht,
  locale = 'tr',
}: {
  yacht: HomePopularYachtCardData
  locale?: SiteLocale
}) {
  const { isSaved, toggle } = useWishlist()
  const href = detailHref(yacht, locale)
  const rows = specRows(yacht.specifications, locale)
  const name = yacht.name?.trim() || 'Yat'
  const typeLabel = yacht.yachtType && yacht.yachtType !== 'other' ? yachtTypeLabel(yacht.yachtType, locale) : null
  const subtitle = [typeLabel, yacht.marina?.trim() || yacht.locationTitle?.trim()].filter(Boolean).join(' - ')
  const licenceNote = yacht.sailingLicenceRequired?.trim() || null
  const rating = yacht.rating ?? 0
  const saved = isSaved(yacht._id)

  const daily = yacht.dailyRentalEnabled !== false && yacht.priceFrom != null
  const priceText = daily
    ? `${yacht.priceFrom!.toLocaleString('tr-TR')} ₺`
    : yacht.overnightRentalEnabled === true
      ? formatYachtMobileOvernightTotal(
          yacht.overnightTotalPrice ?? undefined,
          yacht.overnightNightPricing,
          yacht.currency ?? 'TRY',
        )?.trim() || null
      : null

  return (
    <article className={`group ${styles.card} ${styles.yacht}`}>
      <div className={styles.media}>
        {yacht.coverImageUrl ? (
          <CoverImage
            src={yacht.coverImageUrl}
            alt={yacht.coverImageAlt || name}
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        ) : null}
        <div className={styles.badges}>
          <span className={styles.badge}>
            <Zap fill="currentColor" strokeWidth={2} aria-hidden />
            {INSTANT_LABEL[locale]}
          </span>
          {yacht.isFeatured && <span className={`${styles.badge} ${styles.badgeFeatured}`}>{FEATURED_LABEL[locale]}</span>}
        </div>
        <button
          type="button"
          aria-label={`${FAVORITE_LABEL[locale]}: ${name}`}
          aria-pressed={saved}
          onClick={() =>
            toggle({
              id: yacht._id,
              type: 'yacht',
              title: name,
              imageUrl: yacht.coverImageUrl,
              priceLabel: yacht.priceFrom != null ? `${yacht.priceFrom.toLocaleString('tr-TR')} ₺` : null,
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
          <h3 className={styles.title}>
            {/* Bağlantı kartın tamamını kaplar (::after). */}
            {href ? (
              <Link href={href} className={styles.link}>
                {name}
              </Link>
            ) : (
              name
            )}
          </h3>
          {rating > 0 && (
            <span className={styles.rating}>
              <Star aria-hidden />
              {rating.toFixed(1)}
              {yacht.reviewCount ? <span className={styles.ratingCount}>({yacht.reviewCount})</span> : null}
            </span>
          )}
        </div>
        {subtitle && (
          <p className={styles.subtitle}>
            <span>{subtitle}</span>
            {licenceNote && (
              <Info strokeWidth={2} role="img" aria-label={licenceNote}>
                <title>{licenceNote}</title>
              </Info>
            )}
          </p>
        )}

        {rows.length > 0 && (
          <ul className={styles.specs}>
            {rows.map(({ icon, label, value }) => (
              <li key={label}>
                {icon}
                <span>
                  {label}: <strong>{value}</strong>
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className={styles.footer}>
          {priceText ? (
            <p className={styles.price}>
              <span className={styles.priceLabel}>{FROM_LABEL[locale]}</span>
              <span className={styles.priceValue}>{priceText}</span>
              <span className={styles.priceUnit}>{daily ? PER_DAY_LABEL[locale] : OVERNIGHT_LABEL[locale]}</span>
            </p>
          ) : (
            <span />
          )}
          <span className={styles.cta} aria-hidden>
            {getYachtUi(locale).cardViewButton}
          </span>
        </div>
      </div>
    </article>
  )
}
