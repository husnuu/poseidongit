import { Ship } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import { getFerryPageUiStrings } from '@/lib/i18n/strings/ferryPage'
import {
  FERRY_AGE_LABELS,
  FERRY_VEHICLE_LABELS,
  FERRY_VESSEL_KIND_LABELS,
  type FerryPaxFare,
  type FerryVehicleKey,
  type FerryVessel,
} from '@/components/ferry/ferryTypes'
import styles from './FerryContent.module.css'

const AGE_RANGES: Record<SiteLocale, Record<keyof FerryPaxFare, string>> = {
  tr: { adult: '12+ yaş', child: '6–11 yaş', infant: '0–5 yaş' },
  en: { adult: '12+ years', child: '6–11 years', infant: '0–5 years' },
  de: { adult: 'ab 12 Jahren', child: '6–11 Jahre', infant: '0–5 Jahre' },
  ru: { adult: 'от 12 лет', child: '6–11 лет', infant: '0–5 лет' },
}

const PAX_KEYS: (keyof FerryPaxFare)[] = ['adult', 'child', 'infant']
const VEHICLE_KEYS: FerryVehicleKey[] = ['car', 'motorbike']

function formatPeriodDate(iso: string, numberLocale: string, withYear: boolean): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(numberLocale, {
    day: 'numeric',
    month: 'long',
    ...(withYear ? { year: 'numeric' } : {}),
  })
}

type FerryVesselFaresProps = {
  vessels: FerryVessel[]
  period: { from: string; to: string }
  locale: SiteLocale
}

/** Feribot hattı sayfası: hattaki her tekne için tek yön / gidiş-dönüş / aynı gün fiyat tablosu. */
export default function FerryVesselFares({ vessels, period, locale }: FerryVesselFaresProps) {
  if (!vessels.length) return null
  const ui = getFerryPageUiStrings(locale)
  const money = (n: number) => `${n.toLocaleString(ui.numberLocale)} €`
  const hasVehicles = vessels.some((v) => v.vehicleFares)

  return (
    <section aria-labelledby="ferry-fares-heading">
      <h2 id="ferry-fares-heading" className="tourSectionHeading">
        {ui.faresTitle}
      </h2>
      <div className={styles.vessels}>
        {vessels.map((vessel) => {
          const rows: { key: string; label: string; sub?: string; values: number[] }[] = PAX_KEYS.map((key) => ({
            key,
            label: FERRY_AGE_LABELS[locale][key],
            sub: AGE_RANGES[locale][key],
            values: [vessel.fares.oneWay[key], vessel.fares.roundTrip[key], vessel.fares.sameDay[key]],
          }))
          if (vessel.vehicleFares) {
            const vf = vessel.vehicleFares
            for (const key of VEHICLE_KEYS) {
              rows.push({
                key,
                label: FERRY_VEHICLE_LABELS[locale][key],
                values: [vf.oneWay[key], vf.roundTrip[key], vf.sameDay[key]],
              })
            }
          }
          return (
            <div key={vessel.id}>
              <h3 className={styles.vesselName}>
                <Ship strokeWidth={1.75} aria-hidden />
                <span>
                  {vessel.name}
                  {vessel.kind ? (
                    <span className={styles.vesselKind}> · {FERRY_VESSEL_KIND_LABELS[locale][vessel.kind]}</span>
                  ) : null}
                </span>
              </h3>
              <table className={styles.table} aria-label={`${ui.faresTitle}: ${vessel.name}`}>
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="sr-only">{ui.faresTitle}</span>
                    </th>
                    <th scope="col">{ui.faresOneWay}</th>
                    <th scope="col">{ui.faresRoundTrip}</th>
                    <th scope="col">{ui.faresSameDay}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key}>
                      <th scope="row">
                        {row.label}
                        {row.sub && <span className={styles.rowSub}>{row.sub}</span>}
                      </th>
                      {row.values.map((value, i) => (
                        <td key={i}>{money(value)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        })}
      </div>
      <p className={styles.note}>
        {ui.faresNote(
          formatPeriodDate(period.from, ui.numberLocale, false),
          formatPeriodDate(period.to, ui.numberLocale, true),
        )}
        {hasVehicles ? ` ${ui.faresVehicleNote}` : ''}
      </p>
    </section>
  )
}
