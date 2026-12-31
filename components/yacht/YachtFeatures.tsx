import {
  Bath,
  BedDouble,
  CalendarDays,
  Fuel,
  Info,
  Ruler,
  Users,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import type { YachtSpecifications, YachtTechnicalRow } from '@/lib/yachtTypes'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'
import styles from './YachtFeatures.module.css'

type Row = { icon: LucideIcon; label: string; value: string }

function technicalRows(
  spec: YachtSpecifications | null | undefined,
  extra: YachtTechnicalRow[] | undefined,
  ui: ReturnType<typeof getYachtUi>
): Row[] {
  const length = spec?.length?.trim()
  const rows: [LucideIcon, string, string | number | null | undefined][] = [
    [CalendarDays, ui.specBuildYear, spec?.buildYear],
    [Users, ui.specCapacity, spec?.capacity],
    [BedDouble, ui.specCabins, spec?.cabins],
    [Bath, ui.specWc, spec?.wc],
    // Birimi yazılmamış uzunluklar metredir (yat kartıyla aynı kural).
    [Ruler, ui.specLength, length && /^[\d.,]+$/.test(length) ? `${length} m` : length],
    [UserRound, ui.specCrew, spec?.crew],
    [Fuel, ui.specEngine, spec?.engine],
    ...(extra ?? []).map((r): [LucideIcon, string, string | undefined] => [Info, r.label?.trim() ?? '', r.value]),
  ]
  return rows
    .map(([icon, label, value]) => ({ icon, label, value: value == null ? '' : String(value).trim() }))
    .filter((r) => r.label && r.value)
}

/** "Teknedeki olanaklar" | "Teknik özellikler": yan yana iki sade liste; kart ve kutu yok. */
export default function YachtFeatures({
  amenities,
  specifications,
  technicalSpecs,
  locale = 'tr',
}: {
  amenities?: string[]
  specifications?: YachtSpecifications | null
  technicalSpecs?: YachtTechnicalRow[]
  locale?: SiteLocale
}) {
  const ui = getYachtUi(locale)
  const amenityList = (amenities ?? []).map((a) => a?.trim()).filter(Boolean)
  const specs = technicalRows(specifications, technicalSpecs, ui)
  if (!amenityList.length && !specs.length) return null

  return (
    <div className={styles.columns}>
      {amenityList.length > 0 ? (
        <section aria-labelledby="yacht-amenities-heading">
          <h2 id="yacht-amenities-heading" className="tourSectionHeading">
            {ui.amenitiesHeading}
          </h2>
          <ul className={styles.list}>
            {amenityList.map((a, i) => (
              <li key={i} className={`${styles.item} ${styles.bullet}`}>
                {a}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {specs.length > 0 ? (
        <section aria-labelledby="yacht-technical-heading">
          <h2 id="yacht-technical-heading" className="tourSectionHeading">
            {ui.technicalHeading}
          </h2>
          <ul className={styles.list}>
            {specs.map(({ icon: Icon, label, value }) => (
              <li key={label} className={styles.item}>
                <Icon className={styles.icon} strokeWidth={1.75} aria-hidden />
                <span>
                  {label}: <strong>{value}</strong>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
