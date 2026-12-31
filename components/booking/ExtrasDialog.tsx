'use client'

import { useEffect, useRef } from 'react'
import { ArrowRight, X } from 'lucide-react'
import type { BookingWizardState, ExtraForBooking } from '@/lib/sanity/bookingTypes'
import type { BookingWizardUi } from '@/lib/i18n/bookingWizardUi'
import ExtrasList from './ExtrasList'
import booking from './booking.module.css'
import styles from './ClassSelect.module.css'

interface ExtrasDialogProps {
  extras: ExtraForBooking[]
  state: BookingWizardState
  onUpdate: (patch: Partial<BookingWizardState>) => void
  onClose: () => void
  onContinue: () => void
  /** Eklenen bir ekstranın istediği bilgi (ör. otel adı) henüz yazılmadı. */
  missingNote: boolean
  disabled: boolean
  total?: number
  ui: BookingWizardUi
}

/** Sınıf seçiminden bilgiler adımına geçerken açılan ekstralar penceresi. */
export default function ExtrasDialog({
  extras,
  state,
  onUpdate,
  onClose,
  onContinue,
  missingNote,
  disabled,
  total,
  ui,
}: ExtrasDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    // Esc yalnız bu pencereyi kapatır; arkadaki rezervasyon penceresine ulaşmaz.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      dialog?.close()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  const nothingAdded = (state.selectedExtraKeys ?? []).length === 0

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="extras-dialog-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close()
      }}
    >
      <div className={styles.dialogInner}>
        <div className={styles.dialogHead}>
          <h3 id="extras-dialog-title" className={booking.sectionTitlePlain}>
            {ui.extrasTitle}
          </h3>
          <button
            type="button"
            className={styles.dialogClose}
            onClick={() => ref.current?.close()}
            aria-label={ui.modalCloseAria}
          >
            <X width={20} height={20} aria-hidden />
          </button>
        </div>

        <div className={styles.dialogBody}>
          <ExtrasList extras={extras} state={state} onUpdate={onUpdate} ui={ui} />
        </div>

        <div className={styles.dialogFoot}>
          {total != null && (
            <p className={styles.total} aria-live="polite">
              {ui.stepTotalLabel} <strong>{total.toLocaleString(ui.numberLocale)} ₺</strong>
            </p>
          )}
          <button type="button" className={booking.stepBtnPrimary} onClick={onContinue} disabled={disabled}>
            {missingNote ? ui.fillExtraToContinue : nothingAdded ? ui.continueWithoutExtras : ui.continue}
            {!missingNote && <ArrowRight width={16} height={16} aria-hidden />}
          </button>
        </div>
      </div>
    </dialog>
  )
}
