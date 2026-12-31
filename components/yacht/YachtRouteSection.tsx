import { MapPin } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'
import styles from './YachtFeatures.module.css'

export default function YachtRouteSection({ routes, locale = 'tr' }: { routes: string[]; locale?: SiteLocale }) {
  const list = routes.map((r) => r?.trim()).filter(Boolean)
  if (list.length === 0) return null

  return (
    <section aria-labelledby="yacht-routes-heading">
      <h2 id="yacht-routes-heading" className="tourSectionHeading">
        {getYachtUi(locale).routeHeading}
      </h2>
      <ul className={styles.stops}>
        {list.map((text, i) => (
          <li key={i} className={styles.item}>
            <MapPin className={styles.icon} strokeWidth={1.75} aria-hidden />
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
