'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { ArrowRight, CalendarDays, Check, ChevronLeft, Ticket, Users } from 'lucide-react'
import ExtrasDialog from '../ExtrasDialog'
import ExtrasList from '../ExtrasList'
import type {
  TourForBooking,
  BookingWizardState,
  PricingSummary,
} from '@/lib/sanity/bookingTypes'
import { getTourIdForBooking } from '@/lib/sanity/bookingTypes'
import {
  computePricingForSelection,
  getDisplayedAdultUnitPriceForClass,
  getClassStatusForDate,
  getRemainingCapacityForDate,
  getCapForTicketClass,
  isFirstClassKey,
  resolveExtraNoteConfig,
} from '@/lib/sanity/bookingPricing'
import { useAvailability, type UsedByDateAndClass } from '@/lib/hooks/useAvailability'
import type { Availability } from '@/types/availability'
import type { BookingWizardUi } from '@/lib/i18n/bookingWizardUi'
import FirstClassSeatSelector from '../FirstClassSeatSelector'
import styles from '../booking.module.css'
import classStyles from '../ClassSelect.module.css'

/** Sırayla Eco, Premium, First: her sınıfın etiketi ayrı renkte. */
const BADGE_TONES = [classStyles.badgeGreen, classStyles.badgeYellow, classStyles.badgeDark]

interface Step2ClassSelectProps {
  tour: TourForBooking
  state: BookingWizardState
  onUpdate: (patch: Partial<BookingWizardState>) => void
  onPricingComputed: (pricing: PricingSummary | null) => void
  onBack: () => void
  onNext: () => void
  canProceed: boolean
  ctaLabel: string
  ctaDisabled: boolean
  optimisticUsed?: UsedByDateAndClass | null
  availabilityFromParent?: Availability | null
  ui: BookingWizardUi
  /** Tek fiyat turu: sınıf kartları gösterilmez (sınıf sihirbazda otomatik seçili), yalnızca ekstralar. */
  singlePrice?: boolean
}

export default function Step2ClassSelect({
  tour,
  state,
  onUpdate,
  onPricingComputed,
  onBack,
  onNext,
  ctaLabel,
  ctaDisabled,
  optimisticUsed,
  availabilityFromParent,
  ui,
  singlePrice = false,
}: Step2ClassSelectProps) {
  const locaSectionRef = useRef<HTMLDivElement>(null)
  const [extrasOpen, setExtrasOpen] = useState(false)
  const extrasList = tour.extras ?? []
  const hasExtras = extrasList.length > 0
  const selectedExtraKeys = state.selectedExtraKeys ?? []

  const datesToFetch = useMemo(
    () => (state.selectedDate ? [state.selectedDate] : []),
    [state.selectedDate]
  )
  const { usedByDate, availability } = useAvailability(getTourIdForBooking(tour), datesToFetch, {
    tourSlug: tour?.slug,
    optimisticUsed,
  })

  const capacityForDate = state.selectedDate
    ? getRemainingCapacityForDate(tour, state.selectedDate, usedByDate)
    : null

  const hasOptimisticForDate = Boolean(
    state.selectedDate &&
      optimisticUsed?.[state.selectedDate] &&
      Object.keys(optimisticUsed[state.selectedDate]).length > 0
  )
  const effectiveAvailability = availabilityFromParent ?? availability

  const capForClass = (classKey: string) => {
    if (
      !hasOptimisticForDate &&
      effectiveAvailability?.date === state.selectedDate &&
      effectiveAvailability?.classes[classKey] != null
    )
      return effectiveAvailability.classes[classKey].remaining
    return getCapForTicketClass(capacityForDate, classKey)
  }

  const totalPax = state.counts.adult + state.counts.child + state.counts.baby
  const isSelectedClassFirst = Boolean(state.selectedClassKey && isFirstClassKey(tour, state.selectedClassKey))
  const requiredFirstClassLocas = isSelectedClassFirst ? Math.ceil(totalPax / 2) : 0
  const hasRequiredFirstClassLocas =
    !isSelectedClassFirst || (state.firstClassLocas?.length ?? 0) === requiredFirstClassLocas

  useEffect(() => {
    // Tek fiyatta sınıf sabittir; sıfırlanırsa sihirbaz yeniden seçer ve döngüye girer.
    if (singlePrice) return
    const total = state.counts.adult + state.counts.child + state.counts.baby
    if (state.selectedClassKey === 'first' && (state.counts.child > 0 || state.counts.baby > 0)) {
      onUpdate({ selectedClassKey: null, firstClassLocas: [] })
      return
    }
    if (state.selectedClassKey === 'first' && total % 2 !== 0) {
      onUpdate({ selectedClassKey: null, firstClassLocas: [] })
      return
    }
    if (state.selectedDate && state.selectedClassKey) {
      const status = getClassStatusForDate(tour, state.selectedDate, state.selectedClassKey)
      if (status === 'full' || status === 'closed') onUpdate({ selectedClassKey: null, firstClassLocas: [] })
    }
  }, [
    tour,
    state.selectedDate,
    state.selectedClassKey,
    state.counts.adult,
    state.counts.child,
    state.counts.baby,
    onUpdate,
    singlePrice,
  ])

  // First seçilince loca seçimi görünür alana gelir.
  const needsLoca = !hasRequiredFirstClassLocas
  const scrolledFor = useRef(needsLoca)
  useEffect(() => {
    // Adıma geri dönüldüğünde sayfa yerinde kalır.
    if (scrolledFor.current === needsLoca) return
    scrolledFor.current = needsLoca
    if (!needsLoca) return
    const t = setTimeout(() => locaSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
    return () => clearTimeout(t)
  }, [needsLoca])

  useEffect(() => {
    if (!state.selectedDate || !state.selectedClassKey) {
      onPricingComputed(null)
      return
    }
    const summary = computePricingForSelection(
      tour,
      state.selectedDate,
      state.selectedClassKey,
      state.counts,
      state.selectedExtraKeys,
      state.extraNotes,
      state.extraQuantities
    )
    onPricingComputed(summary)
  }, [
    tour,
    state.selectedDate,
    state.selectedClassKey,
    state.counts.adult,
    state.counts.child,
    state.counts.baby,
    state.selectedExtraKeys,
    state.extraNotes,
    state.extraQuantities,
    onPricingComputed,
  ])

  const dateFormatted = state.selectedDate
    ? new Date(state.selectedDate + 'T00:00:00').toLocaleDateString(ui.numberLocale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '—'

  const paxLabel = (() => {
    const parts: string[] = []
    if (state.counts.adult > 0) parts.push(`${state.counts.adult} ${ui.adult}`)
    if (state.counts.child > 0) parts.push(`${state.counts.child} ${ui.child}`)
    if (state.counts.baby > 0) parts.push(`${state.counts.baby} ${ui.baby}`)
    return parts.join(' · ')
  })()

  if (!state.selectedDate) return null

  const missingNote = extrasList.some(
    (extra) =>
      selectedExtraKeys.includes(extra.key) &&
      resolveExtraNoteConfig(extra).requiresNote &&
      !state.extraNotes?.[extra.key]?.trim()
  )
  /** Eksik bir seçim varsa buton kapalıdır ve ne gerektiğini söyler. */
  const missingHint = !state.selectedClassKey
    ? ui.pickClassToContinue
    : !hasRequiredFirstClassLocas
      ? ui.pickLocaToContinue
      : missingNote && singlePrice
        ? ui.fillExtraToContinue
        : null
  /** Ekstralar sonraki adıma geçerken pencerede sorulur; tek fiyatta adımın kendisi zaten ekstralardır. */
  const asksExtras = hasExtras && !singlePrice
  const classReady =
    !!state.selectedClassKey && hasRequiredFirstClassLocas && capForClass(state.selectedClassKey) >= totalPax
  const total = state.pricingSummary?.total

  return (
    <div className={styles.stepContent}>

      {/* Info bar — seçilen tarih + kişi */}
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

      {/* Tek fiyat turu: sınıf seçimi yok — yalnızca kapasite uyarısı (ekstralar aşağıda). */}
      {singlePrice && state.selectedClassKey && capForClass(state.selectedClassKey) < totalPax && (
        <p className={styles.errorText} style={{ marginTop: 12 }} role="alert">
          {ui.singlePriceCapacityShortage}
        </p>
      )}

      {/* Sınıf seçim bölümü — flat */}
      {!singlePrice && (
      <div className={styles.sectionFlat} style={{ paddingTop: 0 }}>
        {/* Diğer adımlarla aynı başlık dili: büyük başlık + kısa mavi çizgi. */}
        <div className={styles.sectionHeaderPlain}>
          <h3 className={styles.sectionTitlePlain}>{ui.classSelectTitle}</h3>
        </div>

        <div className={classStyles.list} role="radiogroup" aria-label={ui.classSelectTitle}>
          {(tour.ticketClasses ?? []).map((cls, index) => {
            const selected = state.selectedClassKey === cls.key
            const cap = capForClass(cls.key)
            const status = getClassStatusForDate(tour, state.selectedDate!, cls.key)
            const isFull = status === 'full' || cap === 0
            const isClosed = status === 'closed'
            const oddPax = cls.key === 'first' && totalPax % 2 !== 0
            const underAge = cls.key === 'first' && state.counts.child + state.counts.baby > 0
            /** Kapalı/dolu sınıf etiketle, diğer engeller cümleyle anlatılır. */
            const statusLabel = isClosed ? ui.statusClosed : isFull ? ui.statusFull : null
            const reason = statusLabel
              ? null
              : oddPax
                ? ui.bungalowTwoPersonOdd
                : underAge
                  ? ui.firstClassAdultsOnly
                  : cap < totalPax
                    ? ui.insufficientCapLine()
                    : null
            const available = !statusLabel && !reason
            const price = getDisplayedAdultUnitPriceForClass(tour, state.selectedDate!, cls)

            return (
              <label
                key={cls.key}
                className={`${classStyles.card} ${selected ? classStyles.cardSelected : ''} ${available ? '' : classStyles.cardOff}`}
              >
                <input
                  type="radio"
                  name="ticket-class"
                  className={classStyles.radio}
                  value={cls.key}
                  checked={selected}
                  disabled={!available}
                  aria-label={`${cls.label}${price != null ? `, ${price.toLocaleString(ui.numberLocale)} ₺` : ''}`}
                  onChange={() =>
                    onUpdate({
                      selectedClassKey: cls.key,
                      ...(isFirstClassKey(tour, cls.key) ? {} : { firstClassLocas: [] }),
                    })
                  }
                />
                <span className={classStyles.photo}>
                  {cls.classImage?.url ? (
                    <Image src={`${cls.classImage.url}?w=640&h=640&fit=crop`} alt="" width={640} height={640} />
                  ) : (
                    <Ticket width={30} height={30} aria-hidden />
                  )}
                </span>
                <div className={`${classStyles.head} ${statusLabel ? classStyles.headWide : ''}`}>
                  {cls.badge && (
                    <span className={`${classStyles.badge} ${BADGE_TONES[index % BADGE_TONES.length]}`}>
                      {cls.badge}
                    </span>
                  )}
                  <h4 className={classStyles.title}>{cls.label}</h4>
                  {price != null && (
                    <p className={classStyles.price}>
                      {price.toLocaleString(ui.numberLocale)} ₺ <span>{ui.extraPerPersonSuffix}</span>
                    </p>
                  )}
                  {statusLabel ? (
                    <span className={classStyles.status}>{statusLabel}</span>
                  ) : available ? (
                    <span className={classStyles.mark} aria-hidden>
                      {selected && <Check width={15} height={15} strokeWidth={3} />}
                    </span>
                  ) : null}
                </div>
                <div className={classStyles.body}>
                  {reason && <p className={classStyles.reason}>{reason}</p>}
                  {cls.description && <p className={classStyles.desc}>{cls.description}</p>}
                  {cls.bullets && cls.bullets.length > 0 && (
                    <ul className={classStyles.bullets}>
                      {cls.bullets.slice(0, 3).map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </label>
            )
          })}
        </div>

        {state.selectedClassKey && capForClass(state.selectedClassKey) < totalPax && (
          <p className={styles.errorText} style={{ marginTop: 12 }} role="alert">
            {ui.classCapacityShortage()}
          </p>
        )}
      </div>
      )}

      {/* First Class loca seçimi */}
      {!singlePrice &&
        state.selectedClassKey &&
        isFirstClassKey(tour, state.selectedClassKey) &&
        (() => {
          const requiredLocas = Math.ceil(totalPax / 2)
          const selected = state.firstClassLocas ?? []
          const handleToggle = (locaId: string) => {
            const id = locaId.trim().toUpperCase()
            if (selected.includes(id)) {
              onUpdate({ firstClassLocas: selected.filter((x) => x !== id) })
            } else if (selected.length < requiredLocas) {
              onUpdate({ firstClassLocas: [...selected, id] })
            }
          }
          return (
            <div ref={locaSectionRef} className={styles.sectionFlat}>
              <div className={styles.sectionHeaderPlain}>
                <h3 className={styles.sectionTitlePlain}>{ui.locaSelectTitle}</h3>
              </div>
              <FirstClassSeatSelector
                selectedLocaIds={selected}
                reservedLocaIds={
                  effectiveAvailability?.date === state.selectedDate
                    ? effectiveAvailability?.firstClassLocasReserved || []
                    : []
                }
                requiredCount={requiredLocas}
                onToggle={handleToggle}
                onReplace={(removeId, addId) =>
                  onUpdate({
                    firstClassLocas: [
                      ...(state.firstClassLocas ?? []).filter((x) => x !== removeId),
                      addId.trim().toUpperCase(),
                    ],
                  })
                }
                locaUi={ui.firstClassLoca}
              />
            </div>
          )
        })()}

      {hasExtras && singlePrice && (
        <div className={styles.sectionFlat}>
          <div className={styles.sectionHeaderPlain}>
            <h3 className={styles.sectionTitlePlain}>{ui.extrasTitle}</h3>
            <span className={classStyles.optional}>{ui.extrasOptional}</span>
          </div>
          <ExtrasList extras={extrasList} state={state} onUpdate={onUpdate} ui={ui} />
        </div>
      )}

      {/* CTA */}
      <div className={styles.ctaSection}>
        <div className={styles.stepActionsRow}>
          {total != null && (
            <p className={classStyles.total} aria-live="polite">
              {ui.stepTotalLabel} <strong>{total.toLocaleString(ui.numberLocale)} ₺</strong>
            </p>
          )}
          <button
            type="button"
            className={styles.stepBtnPrimary}
            onClick={asksExtras ? () => setExtrasOpen(true) : onNext}
            disabled={asksExtras ? !classReady : ctaDisabled}
          >
            {missingHint ?? ctaLabel}
            {!missingHint && <ArrowRight width={16} height={16} aria-hidden />}
          </button>
          <button
            type="button"
            className={styles.stepBtnBack}
            onClick={onBack}
            aria-label={ui.backAria}
          >
            <ChevronLeft width={16} height={16} aria-hidden />
            {ui.back}
          </button>
        </div>
      </div>

      {asksExtras && extrasOpen && (
        <ExtrasDialog
          extras={extrasList}
          state={state}
          onUpdate={onUpdate}
          onClose={() => setExtrasOpen(false)}
          onContinue={onNext}
          missingNote={missingNote}
          disabled={ctaDisabled}
          total={total}
          ui={ui}
        />
      )}
    </div>
  )
}
