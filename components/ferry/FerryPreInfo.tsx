import { BookUser, Car, Clock, Info, Stamp, type LucideIcon } from 'lucide-react'
import styles from '@/components/yacht/YachtPolicySections.module.css'

/** Başlıklar dört dilde serbest metin; ikon başlıktaki kelimeye göre seçilir. */
const ICON_RULES: [RegExp, LucideIcon][] = [
  [/pasaport|passport|reisepass|паспорт/i, BookUser],
  [/vize|visa|visum|виза/i, Stamp],
  [/araç|araba|vehicle|\bcar\b|fahrzeug|auto|авто|машин/i, Car],
  [/saat|check-?in|time|zeit|врем|liman|port|hafen|порт/i, Clock],
]

function iconFor(title: string): LucideIcon {
  return ICON_RULES.find(([re]) => re.test(title))?.[1] ?? Info
}

/** Feribot "Bilmeniz Gerekenler": tur ve yat sayfalarındaki "öncesi bilgiler" ile aynı satır düzeni. */
export default function FerryPreInfo({
  heading,
  items,
}: {
  heading: string
  items: { title?: string | null; body?: string | null }[]
}) {
  const rows = items.filter((it) => it.title?.trim() || it.body?.trim())
  if (!rows.length) return null

  return (
    <section aria-labelledby="ferry-pre-info-heading">
      <h2 id="ferry-pre-info-heading" className="tourSectionHeading">
        {heading}
      </h2>
      <ul className={styles.rows}>
        {rows.map((item, i) => {
          const Icon = iconFor(item.title ?? '')
          return (
            <li key={i} className={styles.row}>
              <Icon className={styles.rowIcon} strokeWidth={1.75} aria-hidden />
              <div className={styles.rowText}>
                {item.title?.trim() ? <h3 className={styles.rowTitle}>{item.title}</h3> : null}
                {item.body?.trim() ? (
                  <div className={styles.rowBody}>
                    <p>{item.body}</p>
                  </div>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
