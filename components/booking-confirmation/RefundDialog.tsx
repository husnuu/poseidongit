'use client'

import { useState } from 'react'
import type { BookingConfirmationUi } from './bookingConfirmationUi'
import TicketDialog from './TicketDialog'
import styles from './Ticket.module.css'

/** İade talebi penceresi — onay/bilet sayfası ile rezervasyon yönetimi ortak kullanır. */
export default function RefundDialog({
  bookingId,
  email,
  ui,
  onClose,
  onSent,
}: {
  bookingId: string
  email: string
  ui: BookingConfirmationUi
  onClose: () => void
  onSent: (message: string) => void
}) {
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    setSending(true)
    setError(null)
    try {
      const res = await fetch('/api/booking/refund-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, email, reason: reason.trim() || undefined }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.ok) {
        setError(json.error ?? 'İade talebi gönderilemedi.')
        return
      }
      onSent(String(json.message ?? ui.refundAlreadyRequestedNotice))
    } catch {
      setError('Bağlantı hatası.')
    } finally {
      setSending(false)
    }
  }

  return (
    <TicketDialog title={ui.refundModalTitle} closeLabel={ui.close} onClose={() => !sending && onClose()}>
      <p>{ui.refundModalBody}</p>
      <label className={styles.field} style={{ marginTop: 18 }}>
        {ui.refundReasonLabel}
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder={ui.refundReasonPlaceholder}
          className={styles.input}
        />
      </label>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.buttons}>
        <button type="button" onClick={send} disabled={sending} className={styles.button}>
          {sending ? ui.refundSending : ui.refundModalConfirm}
        </button>
        <button type="button" onClick={onClose} disabled={sending} className={styles.buttonOutline}>
          {ui.refundModalCancel}
        </button>
      </div>
    </TicketDialog>
  )
}
