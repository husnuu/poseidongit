import Link from 'next/link'
import { ArrowRight, MapPin } from 'lucide-react'
import CoverImage from '@/components/ui/CoverImage'
import styles from '@/components/ui/ListingCard.module.css'

export interface CoveCardProps {
  title: string
  description?: string | null
  imageUrl: string | null
  alt?: string | null
  locationTag?: string | null
  noImageLabel?: string
  detailHint?: string
  /** Koyun detay sayfası (/koylar/<slug>). */
  href: string
  ariaLabel?: string
}

/** Koy kartı: koylar listesi ve koy sayfasındaki "Diğer koylar" (tur/yat kartıyla aynı görünüm). */
export default function CoveCard({
  title,
  description,
  imageUrl,
  alt,
  locationTag,
  noImageLabel = 'Görsel yok',
  detailHint = 'Keşfet',
  href,
  ariaLabel,
}: CoveCardProps) {
  return (
    <article className={`group ${styles.card}`}>
      <div className={styles.media}>
        {imageUrl ? (
          <CoverImage
            src={imageUrl}
            alt={alt || title}
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">{noImageLabel}</div>
        )}
        {locationTag?.trim() && (
          <div className={styles.badges}>
            <span className={styles.badge}>
              <MapPin strokeWidth={2.4} aria-hidden />
              {locationTag}
            </span>
          </div>
        )}
      </div>

      <div className={styles.body}>
        <h3 className={`${styles.title} ${styles.titleClamp}`}>
          {/* Bağlantı kartın tamamını kaplar (::after). */}
          <Link href={href} aria-label={ariaLabel} className={styles.link}>
            {title}
          </Link>
        </h3>
        {description?.trim() && <p className={styles.description}>{description}</p>}
        <span className={styles.more} aria-hidden>
          {detailHint}
          <ArrowRight strokeWidth={2.2} />
        </span>
      </div>
    </article>
  )
}
