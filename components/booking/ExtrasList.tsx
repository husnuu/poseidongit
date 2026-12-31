'use client'

import Image from 'next/image'
import { Check, Plus } from 'lucide-react'
import type { BookingWizardState, ExtraForBooking } from '@/lib/sanity/bookingTypes'
import { resolveExtraNoteConfig } from '@/lib/sanity/bookingPricing'
import type { BookingWizardUi } from '@/lib/i18n/bookingWizardUi'
import FloatingInput from '@/components/ui/FloatingInput'
import booking from './booking.module.css'
import styles from './ClassSelect.module.css'

interface ExtrasListProps {
  extras: ExtraForBooking[]
  state: BookingWizardState
  onUpdate: (patch: Partial<BookingWizardState>) => void
  ui: BookingWizardUi
}

/** Ekstralar: sınıf adımının içinde sade liste; eklenince altında kişi sayısı ve not açılır. */
export default function ExtrasList({ extras, state, onUpdate, ui }: ExtrasListProps) {
  const selectedKeys = state.selectedExtraKeys ?? []
  const notes = state.extraNotes ?? {}
  const quantities = state.extraQuantities ?? {}
  const totalPax = state.counts.adult + state.counts.child + state.counts.baby

  const toggle = (key: string) => {
    if (selectedKeys.includes(key)) {
      const { [key]: _removed, ...rest } = quantities
      onUpdate({ selectedExtraKeys: selectedKeys.filter((k) => k !== key), extraQuantities: rest })
    } else {
      // Varsayılan: tüm misafirler için (kişi başı ekstralarda sonra azaltılabilir).
      onUpdate({ selectedExtraKeys: [...selectedKeys, key], extraQuantities: { ...quantities, [key]: totalPax } })
    }
  }

  return (
    <ul className={styles.extras}>
      {extras.map((extra) => {
        const selected = selectedKeys.includes(extra.key)
        const { requiresNote, noteLabel } = resolveExtraNoteConfig(extra)
        const qty = Math.min(totalPax, Math.max(1, quantities[extra.key] ?? totalPax))
        const setQty = (n: number) => onUpdate({ extraQuantities: { ...quantities, [extra.key]: n } })
        const showQty = extra.priceType === 'perPerson' && totalPax > 1
        return (
          <li key={extra.key} className={styles.extra}>
            <div className={styles.extraRow}>
              <span className={styles.extraThumb} aria-hidden>
                {extra.image?.url ? (
                  <Image src={extra.image.url} alt="" width={144} height={144} />
                ) : (
                  extra.icon || '✨'
                )}
              </span>
              <div className={styles.extraText}>
                <h4 className={styles.extraTitle}>{extra.title}</h4>
                {extra.description && <p className={styles.extraDesc}>{extra.description}</p>}
                <p className={styles.extraPrice}>
                  {extra.price.toLocaleString(ui.numberLocale)} ₺{' '}
                  <span>{extra.priceType === 'perPerson' ? ui.extraPerPersonSuffix : ui.extraTotalSuffix}</span>
                </p>
              </div>
              <button
                type="button"
                className={`${styles.addBtn} ${selected ? styles.addBtnOn : ''}`}
                onClick={() => toggle(extra.key)}
                aria-pressed={selected}
                aria-label={`${extra.title}: ${selected ? ui.extraAdded : ui.extraAdd}`}
              >
                {selected ? <Check aria-hidden /> : <Plus aria-hidden />}
                {selected ? ui.extraAdded : ui.extraAdd}
              </button>
            </div>

            {selected && (showQty || requiresNote) && (
              <div className={`${styles.extraOptions} ${booking.customerForm}`}>
                {showQty && (
                  <div className={styles.extraQty}>
                    <span className={styles.extraQtyLabel}>
                      {ui.extraQuantityLabel}
                      <strong>{(extra.price * qty).toLocaleString(ui.numberLocale)} ₺</strong>
                    </span>
                    <div className={booking.counterControls}>
                      <button
                        type="button"
                        className={booking.counterBtn}
                        onClick={() => setQty(qty - 1)}
                        disabled={qty <= 1}
                        aria-label={ui.decreaseAria}
                      >
                        −
                      </button>
                      <span className={booking.counterValue} aria-live="polite">
                        {qty}
                      </span>
                      <button
                        type="button"
                        className={`${booking.counterBtn} ${booking.counterBtnPlus}`}
                        onClick={() => setQty(qty + 1)}
                        disabled={qty >= totalPax}
                        aria-label={ui.increaseAria}
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}
                {requiresNote && (
                  <FloatingInput
                    label={`${noteLabel || ui.extraNoteDefaultLabel} *`}
                    value={notes[extra.key] ?? ''}
                    onChange={(e) => onUpdate({ extraNotes: { ...notes, [extra.key]: e.target.value } })}
                    maxLength={200}
                    aria-required
                  />
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
