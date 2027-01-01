'use client'

import { MOBILE_BOTTOM_CTA_BAR_ID } from '@/lib/mobileBottomCtaBarId'
import styles from '@/components/MobileStickyBookingBar.module.css'

interface FerryMobileStickyBarProps {
  fromPrice: number | null
  currency: string
  numberLocale: string
  ctaLabel: string
  perPersonLabel: string
  continueForPriceLabel: string
  onReserve: () => void
  isModalOpen: boolean
}

export default function FerryMobileStickyBar({
  fromPrice,
  currency,
  numberLocale,
  ctaLabel,
  perPersonLabel,
  continueForPriceLabel,
  onReserve,
  isModalOpen,
}: FerryMobileStickyBarProps) {
  if (isModalOpen) return null

  return (
    <div id={MOBILE_BOTTOM_CTA_BAR_ID} className={styles.bookingBar}>
      <div className={styles.bookingBarInner}>
        <div className={styles.priceBlock}>
          {fromPrice != null ? (
            <span className={styles.priceValue}>
              {fromPrice.toLocaleString(numberLocale)} {currency}
            </span>
          ) : (
            <span className={styles.priceValueSmall}>{continueForPriceLabel}</span>
          )}
          <span className={styles.priceFrom}>{perPersonLabel}</span>
        </div>
        <div className={styles.rightBlock}>
          <button type="button" className={styles.ctaButton} onClick={onReserve} aria-label={ctaLabel}>
            {ctaLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
