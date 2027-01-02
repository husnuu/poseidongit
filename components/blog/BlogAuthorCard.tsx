import Image from 'next/image'
import Link from 'next/link'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import styles from './BlogAuthorCard.module.css'

export type BlogAuthorCardData = {
  name?: string | null
  photoUrl?: string | null
}

/** Bilgiler tur sayfalarındaki kaptan metninden: 1988'den beri Çeşme'de denizde. */
const COPY: Record<SiteLocale, { hello: string; paragraphs: (name: string) => string[]; cta: string }> = {
  tr: {
    hello: 'Selamlar!',
    paragraphs: (name) => [
      `Ben Kaptan ${name}. 1988 yılından beri Çeşme’de denizdeyim; yıllar içinde pek çok misafirimizi Çeşme’nin en güzel koylarına götürdük.`,
      'Bu blogda Çeşme’nin koylarını, gezilecek yerlerini ve tatilinizi kolaylaştıracak önerileri paylaşıyoruz.',
      'Haydi, bu kıyıları birlikte keşfedelim!',
    ],
    cta: 'Turları keşfet',
  },
  en: {
    hello: 'Hello!',
    paragraphs: (name) => [
      `I’m Captain ${name}. I’ve been at sea in Çeşme since 1988, and over the years we’ve taken many guests to its most beautiful coves.`,
      'On this blog we share Çeşme’s coves, places to visit and tips that make your holiday easier.',
      'Come and discover this coast with us!',
    ],
    cta: 'Explore the tours',
  },
  de: {
    hello: 'Hallo!',
    paragraphs: (name) => [
      `Ich bin Kapitän ${name}. Seit 1988 bin ich in Çeşme auf See, und wir haben im Laufe der Jahre viele Gäste in die schönsten Buchten gebracht.`,
      'In diesem Blog teilen wir Buchten, Sehenswürdigkeiten und Tipps für Ihren Urlaub in Çeşme.',
      'Entdecken Sie diese Küste mit uns!',
    ],
    cta: 'Touren entdecken',
  },
  ru: {
    hello: 'Здравствуйте!',
    paragraphs: (name) => [
      `Я капитан ${name}. В море в Чешме я с 1988 года, и за эти годы мы показали гостям самые красивые бухты.`,
      'В этом блоге мы рассказываем о бухтах и достопримечательностях Чешме и делимся советами для отпуска.',
      'Откройте для себя это побережье вместе с нами!',
    ],
    cta: 'Смотреть туры',
  },
}

/** Blog yazısının altındaki kaptan kartı; isim ve fotoğraf Sanity'deki `host` kaydından. */
export default function BlogAuthorCard({ author, locale = 'tr' }: { author: BlogAuthorCardData | null; locale?: SiteLocale }) {
  const name = author?.name?.trim()
  if (!name || !author?.photoUrl) return null
  const copy = COPY[locale]

  return (
    <aside className={styles.card} aria-label={name}>
      <Image src={author.photoUrl} alt={name} width={128} height={128} className={styles.avatar} sizes="128px" />
      <p className={styles.hello}>{copy.hello}</p>
      {copy.paragraphs(name).map((p) => (
        <p key={p} className={styles.text}>
          {p}
        </p>
      ))}
      <Link href={withLocalePath(locale, '/turlar')} className={styles.cta}>
        {copy.cta}
      </Link>
    </aside>
  )
}
