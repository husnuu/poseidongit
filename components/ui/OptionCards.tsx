import type { ReactNode } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import styles from './OptionCards.module.css'

export type OptionCard = { icon: ReactNode; title: string; text: string; href: string; external?: boolean }

/** Sayfa sonu: ortalı başlık ve yan yana seçenek kutuları (yardım merkezi, hakkımızda). */
export default function OptionCards({
  id,
  heading,
  text,
  options,
}: {
  id: string
  heading: string
  text: string
  options: OptionCard[]
}) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className={`tourSectionHeading ${styles.title}`}>
        {heading}
      </h2>
      <p className={styles.text}>{text}</p>
      <ul className={styles.list}>
        {options.map((o) => {
          const inner = (
            <>
              {o.icon}
              <span className={styles.label}>
                <strong>{o.title}</strong>
                <span>{o.text}</span>
              </span>
              <ChevronRight className={styles.arrow} size={20} strokeWidth={2} aria-hidden />
            </>
          )
          return (
            <li key={o.href}>
              {o.href.startsWith('/') ? (
                <Link href={o.href} className={styles.option}>
                  {inner}
                </Link>
              ) : (
                <a
                  href={o.href}
                  className={styles.option}
                  {...(o.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                >
                  {inner}
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
