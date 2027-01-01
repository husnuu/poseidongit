'use client'

import styles from '@/components/booking-confirmation/Ticket.module.css'

export default function FailPageBackButton() {
  return (
    <button type="button" onClick={() => window.history.back()} className={styles.button}>
      Geri dön ve tekrar dene
    </button>
  )
}
