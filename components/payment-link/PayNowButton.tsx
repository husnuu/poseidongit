'use client'

import { useState } from 'react'
import styles from '@/components/booking-confirmation/Ticket.module.css'
import InvoiceTcknField, { useInvoiceTckn } from '@/components/invoice/InvoiceTcknField'
import { submitNestpayForm } from '@/lib/nestpay/submitPaymentForm'

export default function PayNowButton({
  bookingId,
  token,
  label,
  processingLabel,
  errorFallback,
  locale,
}: {
  bookingId: string
  /** Rezervasyonun erişim tokenı — başarısız bir denemeden sonra aynı linkten yeniden ödemek için. */
  token?: string
  label: string
  processingLabel: string
  errorFallback: string
  locale: string
}) {
  const invoice = useInvoiceTckn()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handlePay = async () => {
    if (!invoice.validate()) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/api/payment/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, ...(token ? { token } : {}), ...invoice.payload }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.action || !data.fields) {
        setError(data.error || errorFallback)
        setSubmitting(false)
        return
      }
      submitNestpayForm(data.action, data.fields)
    } catch {
      setError(errorFallback)
      setSubmitting(false)
    }
  }

  return (
    <>
      <InvoiceTcknField state={invoice} locale={locale} className={styles.invoiceField} />
      <button type="button" onClick={handlePay} disabled={submitting} className={styles.button}>
        {submitting ? processingLabel : label}
      </button>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </>
  )
}
