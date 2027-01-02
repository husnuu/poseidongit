'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import FloatingInput from '@/components/ui/FloatingInput'
import { isValidTckn, normalizeTckn } from '@/lib/parasut/tckn'
import styles from './InvoiceTcknField.module.css'

const COPY: Record<string, { label: string; note: string; error: string }> = {
  tr: {
    label: 'T.C. Kimlik No (isteğe bağlı)',
    note: 'T.C. vatandaşıysanız faturanız bu kimlik numarasına düzenlenir.',
    error: '11 haneli geçerli bir T.C. kimlik numarası girin veya boş bırakın.',
  },
  en: {
    label: 'Turkish ID number (optional)',
    note: 'If you are a Turkish citizen, your invoice will be issued to this ID number.',
    error: 'Enter a valid 11-digit Turkish ID number or leave it empty.',
  },
  de: {
    label: 'Türkische Identitätsnummer (optional)',
    note: 'Wenn Sie türkischer Staatsbürger sind, wird Ihre Rechnung auf diese Nummer ausgestellt.',
    error: 'Bitte eine gültige 11-stellige Identitätsnummer eingeben oder leer lassen.',
  },
  ru: {
    label: 'Турецкий ID-номер (необязательно)',
    note: 'Если вы гражданин Турции, счёт будет оформлен на этот номер.',
    error: 'Введите действительный 11-значный номер или оставьте поле пустым.',
  },
}

export interface InvoiceTcknState {
  /** Fatura sistemi kapalıysa alan hiç gösterilmez ve sunucuya bir şey gönderilmez. */
  available: boolean
  value: string
  showError: boolean
  setValue: (v: string) => void
  /** Ödemeye geçmeden önce: geçersizse hatayı gösterir ve false döner. */
  validate: () => boolean
  /** İstek gövdesine eklenecek alan. */
  payload: { invoiceTckn?: string }
}

/** Numara yalnızca bellekte tutulur; tarayıcıya kaydedilmez. */
export function useInvoiceTckn(active = true): InvoiceTcknState {
  const [available, setAvailable] = useState(false)
  const [value, setValueState] = useState('')
  const [showError, setShowError] = useState(false)

  useEffect(() => {
    if (!active) return
    let cancelled = false
    fetch('/api/invoice-options')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { tckn?: boolean } | null) => {
        if (!cancelled) setAvailable(d?.tckn === true)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [active])

  const setValue = useCallback((v: string) => {
    setValueState(normalizeTckn(v))
    setShowError(false)
  }, [])
  const validate = useCallback(() => {
    const ok = !available || !value || isValidTckn(value)
    setShowError(!ok)
    return ok
  }, [available, value])

  const payload = useMemo(() => (available ? { invoiceTckn: value } : {}), [available, value])

  return {
    available,
    value,
    showError,
    setValue,
    validate,
    payload,
  }
}

export default function InvoiceTcknField({ state, locale, className = '' }: { state: InvoiceTcknState; locale: string; className?: string }) {
  if (!state.available) return null
  const copy = COPY[locale] ?? COPY.tr
  return (
    <div className={`${styles.field} ${className}`}>
      <FloatingInput
        id="invoice-tckn"
        label={copy.label}
        inputMode="numeric"
        autoComplete="off"
        maxLength={11}
        value={state.value}
        onChange={(e) => state.setValue(e.target.value)}
        onBlur={() => state.validate()}
        error={state.showError ? copy.error : undefined}
        aria-describedby={state.showError ? 'invoice-tckn-error invoice-tckn-note' : 'invoice-tckn-note'}
      />
      <p id="invoice-tckn-note" className={styles.note}>
        {copy.note}
      </p>
    </div>
  )
}
