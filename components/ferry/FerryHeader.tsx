import { Anchor, Clock, Ship } from 'lucide-react'
import FerryPartnership from '@/components/ferry/FerryPartnership'
import type { SiteLocale } from '@/lib/i18n/config'
import { getFerryPageUiStrings } from '@/lib/i18n/strings/ferryPage'
import styles from '@/components/TourHeader.module.css'

/** Tur başlığıyla (TourHeader) aynı düzen: mavi hat adı, altında gri ikonlu bilgiler, sonra satış ortaklığı. */
export default function FerryHeader({
  title,
  durationLabel,
  routeLabel,
  vesselNames,
  locale,
}: {
  title: string
  durationLabel?: string | null
  routeLabel?: string | null
  vesselNames: string[]
  locale: SiteLocale
}) {
  const ui = getFerryPageUiStrings(locale)
  const icon = { className: styles.metaIcon, strokeWidth: 1.75, 'aria-hidden': true } as const
  const rows = [
    durationLabel ? { key: 'duration', icon: <Clock {...icon} />, text: durationLabel } : null,
    routeLabel ? { key: 'route', icon: <Ship {...icon} />, text: routeLabel } : null,
    vesselNames.length > 0
      ? { key: 'vessels', icon: <Anchor {...icon} />, text: `${ui.headerVessels} ${vesselNames.join(', ')}` }
      : null,
  ].filter((r) => r !== null)

  return (
    <header className={styles.header}>
      <h1 className={styles.title}>
        <span className={styles.titlePrimary}>{title}</span>
      </h1>
      <div className={styles.facts}>
        {rows.map((r) => (
          <div key={r.key} className={styles.metaItem}>
            {r.icon}
            <span className={styles.metaText}>{r.text}</span>
          </div>
        ))}
      </div>
      <FerryPartnership locale={locale} />
    </header>
  )
}
