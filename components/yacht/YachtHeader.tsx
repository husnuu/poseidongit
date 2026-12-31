import { CalendarDays, ChevronRight, Info, MapPin, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import YachtTypeGlyph from '@/components/yacht/YachtTypeGlyph'
import { yachtTypeLabel, type YachtRentalDocument } from '@/lib/yachtTypes'
import { effectiveYachtRentalModes } from '@/lib/yachtRentalModes'
import { yachtDepositPercent } from '@/lib/yachtDetailContent'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'
import styles from '@/components/TourHeader.module.css'

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.metaItem}>
      {icon}
      <span className={styles.metaText}>{children}</span>
    </div>
  )
}

/** Tur başlığıyla (TourHeader) aynı düzen: büyük mavi ad, altında iki sütun gri ikonlu bilgiler. */
export default function YachtHeader({
  yacht,
  locale = 'tr',
  marinaHref,
}: {
  yacht: YachtRentalDocument
  locale?: SiteLocale
  /** Kalkış satırı buraya iner; "Marina hakkında" bilgisi yoksa null. */
  marinaHref: string | null
}) {
  const ui = getYachtUi(locale)
  const icon = { className: styles.metaIcon, strokeWidth: 1.75, 'aria-hidden': true } as const
  const location = yacht.locationTitle?.trim() || ''
  const departure = yacht.departurePoint?.trim() || yacht.marina?.trim() || location
  /** Bölge adı kalkış noktasında geçmiyorsa bilgi işaretinde gösterilir (örn. "Çeşme · Dalyan Marina"). */
  const locationInfo =
    location && departure && !departure.toLocaleLowerCase('tr').includes(location.toLocaleLowerCase('tr'))
      ? `${location} · ${departure}`
      : null
  const modes = effectiveYachtRentalModes(yacht)
  const rentalLabel =
    modes.length === 2
      ? ui.headerRentalBoth
      : modes[0] === 'daily'
        ? ui.headerRentalDaily
        : modes[0] === 'overnight'
          ? ui.headerRentalOvernight
          : null
  const depositPercent = yachtDepositPercent(yacht)

  return (
    <header className={styles.header}>
      <h1 className={styles.title}>
        <span className={styles.titlePrimary}>{yacht.name.trim().toLocaleUpperCase(ui.dateLocale)}</span>
      </h1>
      <div className={styles.facts}>
        <Fact icon={<YachtTypeGlyph yachtType={yacht.yachtType} className={styles.metaIcon} />}>
          {yachtTypeLabel(yacht.yachtType, locale)}
        </Fact>
        {departure ? (
          <Fact icon={<MapPin {...icon} />}>
            {marinaHref ? (
              <a href={marinaHref} className={styles.factLink}>
                {ui.headerDeparture} {departure}
                <ChevronRight className={styles.factChevron} strokeWidth={2} aria-hidden />
              </a>
            ) : (
              <>
                {ui.headerDeparture} {departure}
              </>
            )}
            {locationInfo ? (
              <span className={styles.factInfo} title={locationInfo} role="img" aria-label={ui.locationInfoAria(locationInfo)}>
                <Info strokeWidth={2} aria-hidden />
              </span>
            ) : null}
          </Fact>
        ) : null}
        {depositPercent ? <Fact icon={<Wallet {...icon} />}>{ui.headerDeposit(depositPercent)}</Fact> : null}
        {rentalLabel ? <Fact icon={<CalendarDays {...icon} />}>{rentalLabel}</Fact> : null}
      </div>
    </header>
  )
}
