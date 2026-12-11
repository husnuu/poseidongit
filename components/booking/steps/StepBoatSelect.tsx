'use client'

/* eslint-disable @next/next/no-img-element -- Sanity CDN görselleri, boyut URL parametresiyle */
import { useRef, useState } from 'react'
import { ArrowRight, Camera, CalendarDays, ChevronLeft, Users } from 'lucide-react'
import type { BookingWizardState } from '@/lib/sanity/bookingTypes'
import type { BookingWizardUi } from '@/lib/i18n/bookingWizardUi'
import { privateBoatBlockReason, type PrivateBoatOption } from '@/lib/sanity/privateBoats'
import BoatDetailsDialog, { sanityImageSized } from '../BoatDetailsDialog'
import styles from '../booking.module.css'
import boatStyles from '../BoatSelect.module.css'

interface StepBoatSelectProps {
  boats: PrivateBoatOption[]
  state: BookingWizardState
  onUpdate: (patch: Partial<BookingWizardState>) => void
  onBack: () => void
  onNext: () => void
  ctaLabel: string
  ctaDisabled: boolean
  ui: BookingWizardUi
}

/** Özel tur — 2. adım: tekne seçimi (bkz. lib/sanity/privateBoats.ts). */
export default function StepBoatSelect({ boats, state, onUpdate, onBack, onNext, ctaLabel, ctaDisabled, ui }: StepBoatSelectProps) {
  const [detailsKey, setDetailsKey] = useState<string | null>(null)
  const detailsTriggerRef = useRef<HTMLButtonElement | null>(null)
  const totalPax = state.counts.adult + state.counts.child + state.counts.baby

  const dateFormatted = state.selectedDate
    ? new Date(state.selectedDate + 'T00:00:00').toLocaleDateString(ui.numberLocale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '—'
  const paxLabel = [
    state.counts.adult > 0 ? `${state.counts.adult} ${ui.adult}` : null,
    state.counts.child > 0 ? `${state.counts.child} ${ui.child}` : null,
    state.counts.baby > 0 ? `${state.counts.baby} ${ui.baby}` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const anyAvailable = boats.some((b) => privateBoatBlockReason(b, state.selectedDate, totalPax) === null)
  const detailsBoat = boats.find((b) => b.key === detailsKey) ?? null
  const detailsChoosable = detailsBoat ? privateBoatBlockReason(detailsBoat, state.selectedDate, totalPax) === null : false

  const closeDetails = () => {
    setDetailsKey(null)
    detailsTriggerRef.current?.focus()
  }

  return (
    <div className={styles.stepContent}>
      <div className={styles.classInfoBar}>
        <span className={styles.classInfoChip}>
          <CalendarDays width={12} height={12} aria-hidden />
          {dateFormatted}
        </span>
        <span className={styles.classInfoChip}>
          <Users width={12} height={12} aria-hidden />
          {paxLabel}
        </span>
      </div>

      <div className={styles.sectionFlat} style={{ paddingTop: 0 }}>
        <div className={styles.sectionHeaderPlain}>
          <h3 className={styles.sectionTitlePlain} id="boat-select-title">
            {ui.boatSelectTitle}
          </h3>
        </div>

        {!anyAvailable && (
          <p className={boatStyles.empty} role="alert" style={{ marginBottom: 14 }}>
            {ui.boatNoneAvailable}
          </p>
        )}

        <div className={boatStyles.list} role="radiogroup" aria-labelledby="boat-select-title">
          {boats.map((boat) => {
            const reason = privateBoatBlockReason(boat, state.selectedDate, totalPax)
            const selected = state.selectedBoatKey === boat.key
            const thumb = boat.images[0]?.url
            const specs = [
              boat.cabins ? ui.boatCabins(boat.cabins) : null,
              boat.capacity ? ui.boatGuests(boat.capacity) : null,
              boat.length,
              boat.wc ? ui.boatWc(boat.wc) : null,
            ].filter((s): s is string => !!s)
            return (
              <div
                key={boat.key}
                className={[
                  boatStyles.card,
                  selected ? boatStyles.cardSelected : '',
                  boat.recommended ? boatStyles.cardRecommended : '',
                  reason ? boatStyles.cardDisabled : '',
                ].join(' ')}
              >
                {boat.recommended && <span className={boatStyles.badge}>{ui.boatRecommendedBadge}</span>}
                <label className={boatStyles.cardMain}>
                  <input
                    type="radio"
                    name="private-boat"
                    className={boatStyles.radio}
                    value={boat.key}
                    checked={selected}
                    disabled={reason !== null}
                    onChange={() => onUpdate({ selectedBoatKey: boat.key })}
                  />
                  <span className={boatStyles.thumb}>
                    {thumb && (
                      // Oranı koruyan küçük görsel; kutuyu object-fit: cover doldurur (dikey fotoğraflar da düzgün kırpılır).
                      <img src={sanityImageSized(thumb, 'w=360&h=360&fit=max')} alt="" loading="lazy" />
                    )}
                    {boat.images.length > 1 && (
                      <span className={boatStyles.photoCount} aria-hidden>
                        <Camera width={12} height={12} />
                        {boat.images.length}
                      </span>
                    )}
                  </span>
                  <span className={boatStyles.info}>
                    <span className={boatStyles.titleRow}>
                      <span className={boatStyles.name}>{boat.name}</span>
                      <span className={boatStyles.price}>{`${boat.price.toLocaleString(ui.numberLocale)} ₺`}</span>
                    </span>
                    {specs.length > 0 && (
                      <span className={boatStyles.specs}>
                        {specs.map((s) => (
                          <span key={s}>{s}</span>
                        ))}
                      </span>
                    )}
                    {reason && (
                      <span className={boatStyles.warn}>
                        {reason === 'capacity' && boat.capacity ? ui.boatCapacityShort(boat.capacity) : ui.boatUnavailableOnDate}
                      </span>
                    )}
                  </span>
                </label>
                <button
                  type="button"
                  className={boatStyles.detailsBtn}
                  onClick={(e) => {
                    detailsTriggerRef.current = e.currentTarget
                    setDetailsKey(boat.key)
                  }}
                  aria-label={ui.boatDetailsAria(boat.name)}
                >
                  {ui.boatDetails}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      <div className={styles.ctaSection}>
        <div className={styles.stepActionsRow}>
          <button type="button" className={styles.stepBtnPrimary} onClick={onNext} disabled={ctaDisabled} aria-label={ctaLabel}>
            {ctaLabel}
            <ArrowRight width={16} height={16} aria-hidden />
          </button>
          <button type="button" className={styles.stepBtnBack} onClick={onBack} aria-label={ui.backAria}>
            <ChevronLeft width={16} height={16} aria-hidden />
            {ui.back}
          </button>
        </div>
      </div>

      <BoatDetailsDialog
        boat={detailsBoat}
        onClose={closeDetails}
        onChoose={
          detailsChoosable
            ? (key) => {
                onUpdate({ selectedBoatKey: key })
                closeDetails()
              }
            : undefined
        }
        ui={ui}
      />
    </div>
  )
}
