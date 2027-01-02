'use client'

import Link from 'next/link'
import { Clock, Heart, Ship } from 'lucide-react'
import CoverImage from '@/components/ui/CoverImage'
import styles from '@/components/ui/ListingCard.module.css'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { getFerryPageUiStrings } from '@/lib/i18n/strings/ferryPage'
import { adultFromFare, type FerryAgeTier } from '@/components/ferry/ferryTypes'
import { displayImageProps } from '@/lib/sanityImage'
import { useWishlist } from '@/lib/wishlist/WishlistContext'
import type { IslandKey } from '@/lib/ferry/islandGuides'

export type FerryRouteListItem = {
  _id: string
  title: string | null
  slug: string | null
  cardDescription?: string | null
  coverImageUrl?: string | null
  coverImageAlt?: string | null
  durationLabel?: string | null
  routeLabel?: string | null
  departurePort?: string | null
  arrivalPort?: string | null
  currency?: string | null
  ageTiers?: FerryAgeTier[] | null
  /** Varış adası — liste sayfasındaki ada butonları için. */
  island?: IslandKey | null
}

const VIEW_LABEL: Record<SiteLocale, string> = { tr: 'Seferi görüntüle', en: 'View trip', de: 'Fahrt ansehen', ru: 'Смотреть рейс' }

const FAVORITE_LABEL: Record<SiteLocale, string> = {
  tr: 'Favorilere ekle',
  en: 'Add to favorites',
  de: 'Zu Favoriten hinzufügen',
  ru: 'Добавить в избранное',
}

/** Feribot hattı kartı: ana sayfa, feribot listesi ve hat sayfasının altı (tur/yat kartıyla aynı görünüm). */
export default function FerryRouteCard({ route, locale = 'tr' }: { route: FerryRouteListItem; locale?: SiteLocale }) {
  const ui = getFerryPageUiStrings(locale)
  const { isSaved, toggle } = useWishlist()
  const href = route.slug ? withLocalePath(locale, `/feribot/${route.slug}`) : null
  const title = route.title?.trim() || ui.defaultTitle
  const description = route.cardDescription?.trim()
  const fromPrice = adultFromFare(route.ageTiers ?? [])
  const price =
    fromPrice != null ? `${fromPrice.toLocaleString(ui.numberLocale)} ${route.currency?.trim() || '€'}` : null
  const routeText =
    route.routeLabel?.trim() ||
    (route.departurePort && route.arrivalPort ? `${route.departurePort} ↔ ${route.arrivalPort}` : null)
  const saved = isSaved(route._id)

  const line = { strokeWidth: 1.75, 'aria-hidden': true } as const
  const rows = [
    route.durationLabel && { icon: <Clock {...line} />, text: route.durationLabel },
    routeText && { icon: <Ship {...line} />, text: routeText },
  ].filter((row) => !!row)

  return (
    <article className={`group ${styles.card}`}>
      <div className={styles.media}>
        {route.coverImageUrl ? (
          <CoverImage
            src={route.coverImageUrl}
            alt={route.coverImageAlt || title}
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            {...displayImageProps(route.coverImageUrl)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">{ui.cardNoImage}</div>
        )}
        <button
          type="button"
          aria-label={`${FAVORITE_LABEL[locale]}: ${title}`}
          aria-pressed={saved}
          onClick={() =>
            toggle({
              id: route._id,
              type: 'ferry',
              title,
              imageUrl: route.coverImageUrl,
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
              <span className={styles.priceValue}>{price}</span>
              <span className={styles.priceUnit}>{ui.perPersonLabel}</span>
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
