import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import styles from './CompactBlogCard.module.css'

export type CompactBlogCardPost = {
  _id: string
  title: string | null
  slug: string | null
  coverImageUrl?: string | null
  coverImageAlt?: string | null
  excerpt?: string | null
  publishDate?: string | null
  readingTime?: number | null
  /** "4 dk okuma" */
  readTime?: string | null
}

type CompactBlogCardProps = {
  post: CompactBlogCardPost
  locale?: SiteLocale
  noImageLabel: string
  /** next/image sizes — anasayfa şeridi ~300px, liste gridi daha geniş olabilir */
  imageSizes?: string
  /** Liste sayfasının ilk yazısı: masaüstünde görsel solda, metin sağda geniş kart */
  featured?: boolean
}

const DATE_LOCALE: Record<SiteLocale, string> = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }

const READ_POST: Record<SiteLocale, string> = {
  tr: 'Yazıyı oku',
  en: 'Read post',
  de: 'Weiterlesen',
  ru: 'Читать',
}

const MIN_READ: Record<SiteLocale, (n: number) => string> = {
  tr: (n) => `${n} dk okuma`,
  en: (n) => `${n} min read`,
  de: (n) => `${n} Min. Lesezeit`,
  ru: (n) => `${n} мин чтения`,
}

function formatDate(dateStr: string | null | undefined, locale: SiteLocale): string | null {
  if (!dateStr) return null
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat(DATE_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
}

/** Blog kartı: görsel, tarih · okuma süresi, başlık, özet, "Yazıyı oku". */
export default function CompactBlogCard({
  post,
  locale = 'tr',
  noImageLabel,
  imageSizes = '(max-width: 640px) 77vw, 380px',
  featured = false,
}: CompactBlogCardProps) {
  const href = post.slug ? withLocalePath(locale, `/blog/${post.slug}`) : '#'
  const minutes = post.readingTime ?? (Number.parseInt(post.readTime ?? '', 10) || null)
  const meta = [formatDate(post.publishDate, locale), minutes ? MIN_READ[locale](minutes) : null]
    .filter(Boolean)
    .join(' · ')

  return (
    <Link href={href} className={featured ? `${styles.card} ${styles.featured}` : styles.card}>
      <div className={styles.photo}>
        {post.coverImageUrl ? (
          <Image src={post.coverImageUrl} alt={post.coverImageAlt || post.title || 'Blog'} fill sizes={imageSizes} priority={featured} />
        ) : (
          <div className={styles.noPhoto}>{noImageLabel}</div>
        )}
      </div>
      <div className={styles.body}>
        {meta && <p className={styles.meta}>{meta}</p>}
        <h3 className={styles.title}>{post.title}</h3>
        {post.excerpt && <p className={styles.excerpt}>{post.excerpt}</p>}
        <span className={styles.more}>
          {READ_POST[locale]}
          <ArrowRight size={16} strokeWidth={2} aria-hidden />
        </span>
      </div>
    </Link>
  )
}
