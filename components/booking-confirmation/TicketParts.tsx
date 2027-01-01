import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Mail, Phone } from 'lucide-react'
import Link from 'next/link'
import WhatsappGlyph from '@/components/ui/WhatsappGlyph'
import type { SiteLocale } from '@/lib/i18n/config'
import styles from './Ticket.module.css'

/** Rezervasyon sonrası ekranların (onay, bilet, ödeme, yönetim) ortak parçaları; e-postalarla aynı düzen. */

export function Badge({ icon: Icon, tone = 'gray' }: { icon: LucideIcon; tone?: 'gray' | 'green' | 'red' }) {
  const color = tone === 'green' ? styles.badgeGreen : tone === 'red' ? styles.badgeRed : ''
  return (
    <span className={`${styles.badge} ${color}`} aria-hidden>
      <Icon size={28} strokeWidth={1.75} />
    </span>
  )
}

export function Intro({ title, text, pill, children }: { title: string; text?: string; pill?: string; children?: ReactNode }) {
  return (
    <header>
      {children}
      {pill ? <p className={styles.pill}>{pill}</p> : null}
      <h1 className={styles.title}>{title}</h1>
      {text ? <p className={styles.lead}>{text}</p> : null}
    </header>
  )
}

export function TourPhoto({ src, alt }: { src?: string | null; alt: string }) {
  if (!src) return null
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={1200} height={620} className={styles.photo} />
}

type PairCell = { label: string; value: string; sub?: string | null }

/** Yan yana iki bilgi, arada ince çizgi: tarih | kalkış. */
export function Pair({ items }: { items: [PairCell, PairCell] }) {
  return (
    <div className={styles.pair}>
      {items.map((c) => (
        <div key={c.label}>
          <p className={styles.small}>{c.label}</p>
          <p className={styles.pairValue}>{c.value}</p>
          {c.sub ? <p className={styles.small}>{c.sub}</p> : null}
        </div>
      ))}
    </div>
  )
}

/** Bölüm başlığı, dile uygun büyük harfle (Türkçede i → İ). */
export function Heading({ children, locale }: { children: string; locale: SiteLocale }) {
  return <h2 className={styles.heading}>{children.toLocaleUpperCase(locale)}</h2>
}

export type InfoRow = { label: string; value: ReactNode; icon?: LucideIcon; big?: boolean }

export function Rows({ rows }: { rows: (InfoRow | false | null | undefined)[] }) {
  return (
    <dl className={styles.rows}>
      {rows
        .filter((r): r is InfoRow => !!r && r.value !== '' && r.value != null)
        .map(({ label, value, icon: Icon, big }) => (
          <div key={label} className={`${styles.row} ${big ? styles.rowBig : ''}`}>
            <dt className={styles.rowLabel}>
              {Icon ? <Icon strokeWidth={1.75} aria-hidden /> : null}
              {label}
            </dt>
            <dd className={styles.rowValue}>{value}</dd>
          </div>
        ))}
    </dl>
  )
}

export function Feature({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <li className={styles.feature}>
      <Icon strokeWidth={1.75} aria-hidden />
      <div>
        <strong>{title}</strong>
        {children}
      </div>
    </li>
  )
}

export type HelpContact = { phone: string; email: string; whatsappHref: string | null }

export function HelpContacts({ contact }: { contact: HelpContact }) {
  return (
    <div className={styles.contacts}>
      <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>
        <Phone strokeWidth={1.75} aria-hidden />
        {contact.phone}
      </a>
      {contact.whatsappHref ? (
        <a href={contact.whatsappHref} target="_blank" rel="noopener noreferrer">
          <WhatsappGlyph size={20} />
          WhatsApp
        </a>
      ) : null}
      <a href={`mailto:${contact.email}`}>
        <Mail strokeWidth={1.75} aria-hidden />
        {contact.email}
      </a>
    </div>
  )
}

/** Yalnızca durum bildiren ekran: simge, başlık, kısa açıklama ve buton. */
export function StatusScreen({
  icon,
  tone,
  title,
  text,
  action,
  children,
}: {
  icon: LucideIcon
  tone?: 'gray' | 'green' | 'red'
  title: string
  text: string
  action: { label: string; href: string }
  children?: ReactNode
}) {
  return (
    <div className={`${styles.page} ${styles.status}`}>
      <Intro title={title} text={text}>
        <Badge icon={icon} tone={tone} />
      </Intro>
      <div className={styles.buttons}>
        {children}
        <Link href={action.href} className={children ? styles.buttonOutline : styles.button}>
          {action.label}
        </Link>
      </div>
    </div>
  )
}
