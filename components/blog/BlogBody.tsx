import Image from 'next/image'
import Link from 'next/link'
import { Lightbulb } from 'lucide-react'
import { PortableText, type PortableTextBlock, type PortableTextComponents } from '@portabletext/react'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { urlFor } from '@/lib/sanity'
import type { BlogImageBlock } from '@/lib/blog/richText'
import PhotoCredit from './PhotoCredit'
import styles from './BlogBody.module.css'

const TIP_LABEL: Record<SiteLocale, string> = {
  tr: 'Önerimiz:',
  en: 'Our tip:',
  de: 'Unser Tipp:',
  ru: 'Наш совет:',
}

/** Sanity görsel kimliğinden ölçü: "image-<hash>-4032x2268-jpg". */
function assetSize(ref: string): { width: number; height: number } | null {
  const m = ref.match(/-(\d+)x(\d+)-[a-z]+$/)
  return m ? { width: Number(m[1]), height: Number(m[2]) } : null
}

const MAX_WIDTH = 1600

function BodyImage({ value, locale }: { value: BlogImageBlock; locale: SiteLocale }) {
  const ref = value.asset?._ref
  const size = ref ? assetSize(ref) : value.width && value.height ? { width: value.width, height: value.height } : null
  const src = ref ? urlFor(value).width(MAX_WIDTH).auto('format').url() : value.src
  if (!src || !size) return null
  const width = Math.min(size.width, MAX_WIDTH)
  const height = Math.round((width * size.height) / size.width)
  return (
    <figure className={styles.figure}>
      <Image src={src} alt={value.alt || value.caption || ''} width={width} height={height} sizes="(max-width: 760px) 100vw, 720px" className={styles.image} />
      {(value.caption || value.credit) && (
        <figcaption className={styles.caption}>
          {value.caption}
          {value.credit && (
            <span className={styles.credit}>
              <PhotoCredit photo={value} locale={locale} />
            </span>
          )}
        </figcaption>
      )}
    </figure>
  )
}

/** Blog yazısının gövdesi: başlıklar, görseller, öneri kutusu ve dile uyan bağlantılar. */
export default function BlogBody({ content, locale }: { content: PortableTextBlock[]; locale: SiteLocale }) {
  const components: PortableTextComponents = {
    types: {
      image: ({ value }: { value: BlogImageBlock }) => <BodyImage value={value} locale={locale} />,
    },
    block: {
      blockquote: ({ children }) => (
        <aside className={styles.tip}>
          <Lightbulb className={styles.tipIcon} size={22} strokeWidth={1.75} aria-hidden />
          <p>
            <strong>{TIP_LABEL[locale]}</strong> {children}
          </p>
        </aside>
      ),
    },
    marks: {
      link: ({ children, value }: { children: React.ReactNode; value?: { href?: string } }) => {
        const href = value?.href ?? ''
        if (href.startsWith('/')) return <Link href={withLocalePath(locale, href)}>{children}</Link>
        return (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        )
      },
    },
  }
  return (
    <div className={styles.body}>
      <PortableText value={content} components={components} />
    </div>
  )
}
