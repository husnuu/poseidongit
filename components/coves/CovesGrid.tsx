import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import CoverImage from '@/components/ui/CoverImage'
import styles from './Coves.module.css'

export interface CoveGridItem {
  id: string
  title: string
  description: string | null
  imageUrl: string | null
  alt?: string | null
  /** Koyun detay sayfası (dile göre yerelleştirilmiş). */
  href: string
  ariaLabel: string
}

/** Koy kartları: koylar listesi ve koy sayfasındaki "Diğer koylar". */
export default function CovesGrid({
  items,
  noImageLabel,
  detailHint,
  priorityCount = 0,
}: {
  items: CoveGridItem[]
  noImageLabel: string
  detailHint: string
  /** Sayfa açılınca görünen, öncelikli yüklenecek fotoğraf sayısı. */
  priorityCount?: number
}) {
  return (
    <ul className={styles.grid}>
      {items.map((cove, i) => (
        <li key={cove.id} className={styles.card}>
          <div className={styles.photo}>
            {cove.imageUrl ? (
              <CoverImage
                src={cove.imageUrl}
                alt={cove.alt || cove.title}
                priority={i < priorityCount}
                sizes="(max-width: 599px) 100vw, (max-width: 1023px) 50vw, 360px"
              />
            ) : (
              <span className={styles.noPhoto}>{noImageLabel}</span>
            )}
          </div>
          <h3 className={styles.title}>
            <Link href={cove.href} aria-label={cove.ariaLabel}>
              {cove.title}
            </Link>
          </h3>
          {cove.description?.trim() ? <p className={styles.text}>{cove.description}</p> : null}
          <span className={styles.more} aria-hidden>
            {detailHint}
            <ChevronRight size={17} strokeWidth={2.2} />
          </span>
        </li>
      ))}
    </ul>
  )
}
