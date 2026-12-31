'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import YachtCalendar from '@/components/yacht/YachtCalendar'
import type { SiteLocale } from '@/lib/i18n/config'
import { getBookingWizardUi } from '@/lib/i18n/bookingWizardUi'
import styles from './DateField.module.css'

const TEXT: Record<SiteLocale, { placeholder: string; clear: string }> = {
  tr: { placeholder: 'Tarih seçin', clear: 'Tarihi temizle' },
  en: { placeholder: 'Select a date', clear: 'Clear date' },
  de: { placeholder: 'Datum wählen', clear: 'Datum löschen' },
  ru: { placeholder: 'Выберите дату', clear: 'Очистить дату' },
}

type DateFieldProps = {
  label: string
  /** YYYY-AA-GG ya da boş. */
  value: string
  onChange: (isoDate: string) => void
  locale: SiteLocale
  error?: string
}

/** Tarih kutusu: tıklayınca rezervasyonda kullandığımız takvim açılır (FloatingInput ile aynı --field-* görünümü). */
export default function DateField({ label, value, onChange, locale, error }: DateFieldProps) {
  const id = useId()
  const text = TEXT[locale]
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    popupRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (isoDate: string) => {
    onChange(isoDate)
    setOpen(false)
    triggerRef.current?.focus()
  }

  const shown = value
    ? new Date(`${value}T12:00:00`).toLocaleDateString(getBookingWizardUi(locale).numberLocale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        weekday: 'long',
      })
    : text.placeholder

  return (
    <div
      ref={rootRef}
      className={styles.root}
      onBlur={(e) => {
        // Sekme tuşuyla takvimden çıkılınca kapanır.
        if (e.relatedTarget && !rootRef.current?.contains(e.relatedTarget as Node)) setOpen(false)
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`${styles.trigger} ${open ? styles.open : ''} ${error ? styles.invalid : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-describedby={error ? `${id}-error` : undefined}
      >
        <span className={styles.text}>
          <span id={`${id}-label`} className={styles.label}>
            {label}
          </span>
          <span id={`${id}-value`} className={value ? styles.value : styles.placeholder}>
            {shown}
          </span>
        </span>
        <CalendarDays className={styles.icon} strokeWidth={1.9} aria-hidden />
      </button>

      {open && (
        <div ref={popupRef} className={styles.popup} role="dialog" aria-label={label}>
          <YachtCalendar bare selectedDate={value || null} onSelectDate={pick} locale={locale} />
          {value && (
            <button type="button" className={styles.clear} onClick={() => pick('')}>
              {text.clear}
            </button>
          )}
        </div>
      )}

      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[11px] leading-snug text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
