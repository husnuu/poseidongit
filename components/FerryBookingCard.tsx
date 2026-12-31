import { Check } from 'lucide-react'
import { adultFromFare, type FerryAgeTier } from '@/components/ferry/ferryTypes'
import styles from './StickyBookingCard.module.css'

export type FerryExtraFee = { label?: string | null; amount?: string | null }

interface FerryBookingCardProps {
  title: string
  ageTiers: FerryAgeTier[]
  currency: string
  numberLocale: string
  cashNote?: string | null
  extraFees?: FerryExtraFee[] | null
  bulletItems?: string[] | null
  ctaLabel: string
  perPersonLabel: string
  onReserve: () => void
}

export default function FerryBookingCard({
  title,
  ageTiers,
  currency,
  numberLocale,
  cashNote,
  extraFees,
  bulletItems,
  ctaLabel,
  perPersonLabel,
  onReserve,
}: FerryBookingCardProps) {
  const hasFees = Array.isArray(extraFees) && extraFees.length > 0
  const hasBullets = Array.isArray(bulletItems) && bulletItems.length > 0
  const fromPrice = adultFromFare(ageTiers)

  return (
    <div className={`${styles.content} ${styles.tourCard}`}>
      <h2 className={styles.title}>{title}</h2>

      <div className={styles.tourPrice}>
        {fromPrice != null && (
          <p className={styles.tourPriceLine}>
            {perPersonLabel}{' '}
            <span className={styles.tourPriceValue}>
              {fromPrice.toLocaleString(numberLocale)} {currency}
            </span>
          </p>
        )}
        {cashNote && <span className={styles.depositLine}>{cashNote}</span>}
        {hasFees && (
          <span className={styles.depositLine}>
            {extraFees!
              .filter((f) => f?.label && f?.amount)
              .map((f) => `${f.label} ${f.amount}`)
              .join(' · ')}
          </span>
        )}
      </div>

      <button type="button" className={styles.ctaButton} onClick={onReserve}>
        {ctaLabel}
      </button>

      {hasBullets && (
        <ul className={`${styles.list} ${styles.listBelow}`}>
          {bulletItems!.map((item, i) => (
            <li key={i} className={styles.listItem}>
              <Check className={styles.checkIcon} strokeWidth={2.25} aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
