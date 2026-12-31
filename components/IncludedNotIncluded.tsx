import type { TourPageUi } from '@/lib/i18n/tourPageUi'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import styles from './IncludedNotIncluded.module.css'

interface IncludedNotIncludedProps {
  included?: string[]
  notIncluded?: string[]
  tourUi?: TourPageUi
}

/** Minimal çizgi tik — yeşil (currentColor) */
const CheckIcon = () => (
  <svg width="17" height="17" viewBox="0 0 17 17" fill="none" aria-hidden className={styles.svgStroke}>
    <path
      d="M4 8.5l3 3 6-6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

/** Minimal çarpı — kırmızı (currentColor) */
const XIcon = () => (
  <svg width="17" height="17" viewBox="0 0 17 17" fill="none" aria-hidden className={styles.svgStroke}>
    <path
      d="M4.5 4.5l8 8M12.5 4.5l-8 8"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
)

export default function IncludedNotIncluded({
  included,
  notIncluded,
  tourUi: tourUiProp,
}: IncludedNotIncludedProps) {
  const tourUi = tourUiProp ?? getTourPageUi('tr')
  const hasIncluded = Array.isArray(included) && included.length > 0
  const hasNotIncluded = Array.isArray(notIncluded) && notIncluded.length > 0

  if (!hasIncluded && !hasNotIncluded) return null

  // Geniş ekranda iki başlık, iki sütun. Telefonda ikinci başlık görünmez (ekran okuyucuda kalır):
  // çarpılı maddeler tikli listenin devamı gibi sıralanır.
  return (
    <section className={styles.columns}>
      {hasIncluded && (
        <div>
          <h2 className="tourSectionHeading">{tourUi.priceIncludedTitle}</h2>
          <ul className={styles.columnList}>
            {included!.map((item, idx) => (
              <li key={idx} className={styles.columnItem}>
                <span className={`${styles.columnIcon} ${styles.columnIconIn}`}>
                  <CheckIcon />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}
      {hasNotIncluded && (
        <div className={hasIncluded ? styles.continued : undefined}>
          <h2 className="tourSectionHeading">{tourUi.priceNotIncludedTitle}</h2>
          <ul className={styles.columnList}>
            {notIncluded!.map((item, idx) => (
              <li key={idx} className={styles.columnItem}>
                <span className={`${styles.columnIcon} ${styles.columnIconOut}`}>
                  <XIcon />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
