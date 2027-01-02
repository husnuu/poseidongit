'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useInvoiceTckn } from '@/components/invoice/InvoiceTcknField'
import { submitNestpayForm } from '@/lib/nestpay/submitPaymentForm'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { getBookingWizardUi } from '@/lib/i18n/bookingWizardUi'
import { createPortal } from 'react-dom'
import { X, Check } from 'lucide-react'
import type { TourForBooking, BookingWizardState, PricingSummary } from '@/lib/sanity/bookingTypes'
import { DEFAULT_BOOKING_STATE, MAX_PAX_FALLBACK, getTourIdForBooking } from '@/lib/sanity/bookingTypes'
import { additionalTravelerSlotCount, resizeAdditionalTravelers } from '@/lib/bookingAdditionalTravelers'
import { allPassengersAreMale, resizeInfantGenders } from '@/lib/bookingPassengerGender'
import { getRemainingCapacityForDate, computePricingForSelection, isFirstClassKey, resolveExtraNoteConfig } from '@/lib/sanity/bookingPricing'
import { useAvailability, type UsedByDateAndClass } from '@/lib/hooks/useAvailability'
import { singlePriceClass } from '@/lib/sanity/singlePrice'
import { isPrivateTour, PRIVATE_TOUR_CLASS_ID, PRIVATE_TOUR_CLASS_NAME } from '@/lib/sanity/privateTour'
import { privateBoatBlockReason, privateBoatOptions, privateBoatsMaxPax } from '@/lib/sanity/privateBoats'
import {
  Step1PeopleDate,
  Step2ClassSelect,
  Step3CustomerInfo,
  Step4Payment,
} from './steps'
import StepBoatSelect from './steps/StepBoatSelect'
import PaymentSuccessPanel from './PaymentSuccessPanel'
import { readPartnerRef } from '@/lib/partner/attribution'
import EmbedHandoffPanel, { type EmbedHandoff } from '@/components/embed/EmbedHandoffPanel'
import { navigateEmbedTop, postToEmbedParent } from '@/components/embed/EmbedShell'
import PaymentLoadingOverlay from './PaymentLoadingOverlay'
import ReservationTourSnapshot from './ReservationTourSnapshot'
import { getBookingConfirmationUi } from '@/components/booking-confirmation/bookingConfirmationUi'
import { Badge, Rows } from '@/components/booking-confirmation/TicketParts'
import ticket from '@/components/booking-confirmation/Ticket.module.css'
import { formatParticipantCountsLine } from '@/lib/i18n/bookingFlowLocale'
import { formatTicketDate } from '@/lib/voucher/formatTicketDate'
import styles from './booking.module.css'

/** CMS başlığının kısa özeti — tire/pipe sonrası alt başlığı atar, tek bakışta tur adı. */
export function shortTourHeading(title: string | undefined | null): string {
  const raw = (title ?? '').replace(/\s+/g, ' ').trim()
  if (!raw) return ''
  const primary = raw.split(/\s+[–—|:]\s+/)[0]?.trim() || raw
  if (primary.length <= 56) return primary
  return `${primary.slice(0, 53).trimEnd()}…`
}

export interface BookingWizardModalProps {
  open: boolean
  onClose: () => void
  tourSlug: string
  initialTourData: TourForBooking
  locale?: SiteLocale
  /** Dedicated /rezervasyon/[slug] page: same wizard UI, no dimmed dismissible overlay */
  variant?: 'modal' | 'page'
  /**
   * Partner sitesine gömülü widget: rezervasyon bu partnere `widget` kanalıyla
   * yazılır; ödeme/onay sayfası iframe içinde değil yeni sekmede açılır.
   */
  embedPartnerSlug?: string
}

export default function BookingWizardModal({
  open,
  onClose,
  tourSlug,
  initialTourData: tour,
  locale = 'tr',
  variant = 'modal',
  embedPartnerSlug,
}: BookingWizardModalProps) {
  const ui = useMemo(() => getBookingWizardUi(locale), [locale])
  const confirmationUi = getBookingConfirmationUi(locale)
  const pageTourTitle = useMemo(
    () => (variant === 'page' && !embedPartnerSlug ? shortTourHeading(tour.title) : ''),
    [variant, tour.title, embedPartnerSlug]
  )
  const [portalEl, setPortalEl] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const el = document.createElement('div')
    el.id = 'booking-wizard-portal'
    document.body.appendChild(el)
    setPortalEl(el)
    return () => { if (el.parentNode) el.parentNode.removeChild(el) }
  }, [])

  const [state, setState] = useState<BookingWizardState>({
    ...DEFAULT_BOOKING_STATE,
    tourSlug,
  })
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [bookingResult, setBookingResult] = useState<{
    bookingId: string
    accessToken?: string
    summary: { tourTitle: string; date: string; className: string; totalPrice: number; currency: string; status: string }
  } | null>(null)
  const [step3Valid, setStep3Valid] = useState(false)
  const [step3TermsAccepted, setStep3TermsAccepted] = useState(false)
  /** Özel tur talebi başarıyla gönderildi (ödeme yok — teşekkür ekranı). */
  const [privateRequestSent, setPrivateRequestSent] = useState(false)
  /** Widget: rezervasyon kaydedildi, ödeme/bilet yeni sekmede açılacak. */
  const [embedHandoff, setEmbedHandoff] = useState<EmbedHandoff | null>(null)
  /** Rezervasyon başarılı olunca anlık kalan kontenjan = Sanity kapasitesi - (API used + bu). */
  const [optimisticUsed, setOptimisticUsed] = useState<UsedByDateAndClass | null>(null)
  /** Modal her açıldığında güncellenir; useAvailability bu sayede önceki rezervasyonları yeniden çeker. */
  const [availabilityInvalidateKey, setAvailabilityInvalidateKey] = useState('')
  const paneRef = useRef<HTMLDivElement>(null)
  const prevStepRef = useRef(state.step)

  useEffect(() => {
    if (open) setAvailabilityInvalidateKey(String(Date.now()))
  }, [open])

  // Step 2'ye (sınıf/loca) her girildiğinde availability'yi yeniden çek (dolu loca'lar güncel olsun)
  useEffect(() => {
    const prev = prevStepRef.current
    prevStepRef.current = state.step
    if (embedPartnerSlug && prev !== state.step) postToEmbedParent('scrollTop')
    if (prev !== 2 && state.step === 2) setAvailabilityInvalidateKey(String(Date.now()))
  }, [state.step])

  const totalPax = state.counts.adult + state.counts.child + state.counts.baby

  const updateState = useCallback((patch: Partial<BookingWizardState>) => {
    setState((prev) => {
      const next = { ...prev, ...patch }
      if (patch.counts !== undefined) {
        next.additionalTravelers = resizeAdditionalTravelers(prev.additionalTravelers, patch.counts)
        next.infantGenders = resizeInfantGenders(prev.infantGenders, patch.counts.baby)
      }
      return next
    })
  }, [])

  /* Tek fiyat turu: sınıf seçimi yok — turun tek sınıfı her zaman seçili. Ekstra
     hizmet yoksa sınıf/ekstra adımı (2) tamamen atlanır: kişi & tarih → bilgiler. */
  /* Özel tur: grup fiyatı, sınıf/ekstra yok, ödeme yok — kişi & tarih → bilgiler → talep gönder. */
  const isPrivate = useMemo(() => isPrivateTour(tour), [tour])
  // Yalnızca ödemenin burada başladığı akışta: özel tur ve kapıda ödemede fatura bu adımda
  // kesilmez, widget'ta ise müşteri seçimi ödeme sayfasında yapar.
  const invoice = useInvoiceTckn(
    state.step === 3 && !isPrivate && !tour.cashPaymentEnabled && !embedPartnerSlug
  )
  /* Özel turda Sanity'de tekne listesi varsa 2. adım tekne seçimidir (bkz. lib/sanity/privateBoats.ts). */
  const privateBoats = useMemo(() => (isPrivate ? privateBoatOptions(tour) : []), [tour, isPrivate])
  const hasBoatStep = privateBoats.length > 0
  const singleClass = useMemo(() => (isPrivate ? null : singlePriceClass(tour)), [tour, isPrivate])
  const singlePrice = singleClass !== null
  const skipClassStep = (isPrivate && !hasBoatStep) || (singlePrice && !(tour.extras?.length))
  const tourMaxPax = tour.quickFacts?.maxCapacity ?? MAX_PAX_FALLBACK
  /** Tekne seçiminde kişi sınırı en büyük teknenin kapasitesidir. */
  const maxPax = hasBoatStep ? privateBoatsMaxPax(privateBoats, tourMaxPax) : tourMaxPax
  const selectedBoat = hasBoatStep ? privateBoats.find((b) => b.key === state.selectedBoatKey) ?? null : null
  const selectedBoatBlocked = selectedBoat ? privateBoatBlockReason(selectedBoat, state.selectedDate, totalPax) !== null : false

  // Tekne adımına girilince: seçili tekne yoksa ya da artık uygun değilse (kişi/tarih değişti)
  // önce "Kaptanın tavsiyesi", yoksa ilk uygun tekne seçilir.
  useEffect(() => {
    if (!hasBoatStep || state.step !== 2) return
    const ok = (key: string | null | undefined) => {
      const b = privateBoats.find((x) => x.key === key)
      return !!b && privateBoatBlockReason(b, state.selectedDate, totalPax) === null
    }
    if (ok(state.selectedBoatKey)) return
    const pick =
      privateBoats.find((b) => b.recommended && ok(b.key)) ?? privateBoats.find((b) => ok(b.key)) ?? null
    const key = pick?.key ?? null
    if (key !== (state.selectedBoatKey ?? null)) setState((prev) => ({ ...prev, selectedBoatKey: key }))
  }, [hasBoatStep, privateBoats, state.step, state.selectedBoatKey, state.selectedDate, totalPax])
  useEffect(() => {
    if (singleClass && state.selectedClassKey !== singleClass.key) {
      setState((prev) => ({ ...prev, selectedClassKey: singleClass.key, firstClassLocas: [] }))
    }
  }, [singleClass, state.selectedClassKey])

  const onPricingComputed = useCallback((pricingSummary: PricingSummary | null) => {
    setState((prev) => {
      if (prev.pricingSummary === pricingSummary) return prev
      return { ...prev, pricingSummary }
    })
  }, [])

  // Sınıf/tarih/kişi değişince fiyatı her zaman güncelle (geri gelip başka sınıf seçince doğru fiyat görünsün)
  useEffect(() => {
    if (!state.selectedDate || (!isPrivate && !state.selectedClassKey)) {
      setState((prev) => (prev.pricingSummary == null ? prev : { ...prev, pricingSummary: null }))
      return
    }
    const summary = computePricingForSelection(
      tour,
      state.selectedDate,
      state.selectedClassKey,
      state.counts,
      state.selectedExtraKeys,
      state.extraNotes,
      state.extraQuantities,
      hasBoatStep ? state.selectedBoatKey : null
    )
    setState((prev) => {
      if (
        summary &&
        prev.pricingSummary?.total === summary.total &&
        prev.pricingSummary?.currency === summary.currency &&
        prev.pricingSummary?.privateBoatName === summary.privateBoatName
      )
        return prev
      return { ...prev, pricingSummary: summary ?? null }
    })
  }, [
    tour,
    isPrivate,
    hasBoatStep,
    state.selectedBoatKey,
    state.selectedDate,
    state.selectedClassKey,
    state.counts.adult,
    state.counts.child,
    state.counts.baby,
    state.selectedExtraKeys,
    state.extraNotes,
    state.extraQuantities,
  ])

  const handleClose = useCallback(() => {
    setSubmitted(false)
    setPrivateRequestSent(false)
    setEmbedHandoff(null)
    setBookingResult(null)
    setSubmitError(null)
    setOptimisticUsed(null)
    setState((prev) => ({ ...DEFAULT_BOOKING_STATE, tourSlug: prev.tourSlug }))
    onClose()
  }, [onClose, tourSlug])

  useEffect(() => {
    if (!open) return
    if (variant === 'page') return
    const body = document.body
    const prev = { overflow: body.style.overflow, position: body.style.position, top: body.style.top, width: body.style.width }
    const scrollY = window.scrollY
    // iOS Safari body overflow:hidden'ı yok sayar; arka plan sayfa kaymasın diye gövdeyi sabitle.
    body.style.overflow = 'hidden'
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.width = '100%'
    return () => {
      body.style.overflow = prev.overflow
      body.style.position = prev.position
      body.style.top = prev.top
      body.style.width = prev.width
      window.scrollTo(0, scrollY)
    }
  }, [open, variant])

  useEffect(() => {
    if (variant === 'page') return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleClose, variant])

  // Onay ekranına geçince içeriği en üste kaydır
  useEffect(() => {
    if (submitted && paneRef.current) {
      const main = paneRef.current.querySelector('main')
      if (main) main.scrollTop = 0
    }
  }, [submitted])

  // Focus trap
  useEffect(() => {
    if (!open || !paneRef.current || variant === 'page') return
    const pane = paneRef.current
    const focusables = pane.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (first) first.focus()
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }
    pane.addEventListener('keydown', handleKey)
    return () => pane.removeEventListener('keydown', handleKey)
  }, [open, state.step, variant])

  const goNext = useCallback(() => {
    if (state.step >= 4) return
    setState((prev) => {
      const next = skipClassStep && prev.step === 1 ? 3 : prev.step + 1
      return { ...prev, step: next as 1 | 2 | 3 | 4 }
    })
  }, [state.step, skipClassStep])

  const goBack = useCallback(() => {
    if (state.step <= 1) return
    setState((prev) => {
      const next = skipClassStep && prev.step === 3 ? 1 : prev.step - 1
      return { ...prev, step: next as 1 | 2 | 3 | 4 }
    })
  }, [state.step, skipClassStep])

  const datesForAvailability = useMemo(
    () => (state.selectedDate ? [state.selectedDate] : []),
    [state.selectedDate]
  )
  const { usedByDate, availability } = useAvailability(getTourIdForBooking(tour), datesForAvailability, {
    tourSlug: tour?.slug,
    optimisticUsed,
    invalidateKey: open ? availabilityInvalidateKey : '',
  })
  const capacityForSelectedDate =
    state.selectedDate ? getRemainingCapacityForDate(tour, state.selectedDate, usedByDate) : null
  const capacityForSelectedClass =
    state.selectedDate && state.selectedClassKey && capacityForSelectedDate
      ? (capacityForSelectedDate[state.selectedClassKey] ?? 0)
      : 0
  const hasEnoughCapacityStep2 = capacityForSelectedClass >= totalPax
  /** Tek fiyatta sınıf adımı atlanabildiği için kapasite 1. adımda da denetlenir. */
  const singlePriceCapacityShort = singlePrice && !!state.selectedDate && totalPax >= 1 && !hasEnoughCapacityStep2
  const canProceedStep1 =
    totalPax >= 1 && state.counts.adult >= 1 && totalPax <= maxPax && !!state.selectedDate && !singlePriceCapacityShort
  const requiresFirstClassLoca = !singlePrice && isFirstClassKey(tour, state.selectedClassKey)
  const requiredFirstClassLocas = requiresFirstClassLoca ? Math.ceil(totalPax / 2) : 0
  const hasRequiredLocas = (state.firstClassLocas?.length ?? 0) === requiredFirstClassLocas
  const missingRequiredExtraNotes = (state.selectedExtraKeys ?? []).some((key) => {
    const extra = tour.extras?.find((e) => e.key === key)
    if (!extra) return false
    return resolveExtraNoteConfig(extra).requiresNote && !state.extraNotes?.[key]?.trim()
  })
  const canProceedStep2 = hasBoatStep
    ? !!selectedBoat && !selectedBoatBlocked
    : Boolean(
    state.selectedClassKey &&
      state.pricingSummary &&
      hasEnoughCapacityStep2 &&
      (!requiresFirstClassLoca || hasRequiredLocas) &&
      !missingRequiredExtraNotes
  )
  const canProceedStep3 = step3Valid && step3TermsAccepted && (isPrivate || !allPassengersAreMale(state))

  const handleCta = useCallback(async () => {
    if (state.step === 1 && canProceedStep1) goNext()
    else if (state.step === 2 && canProceedStep2) goNext()
    else if (state.step === 3 && canProceedStep3) {
      setSubmitError(null)
      setSubmitting(true)
      const tourId = getTourIdForBooking(tour)
      // PhoneField numarayı ülke koduyla verir ("+90532…"); kod yalnızca eksikse eklenir.
      const phoneDisplay = state.customer.phoneCountryCode && state.customer.phone && !state.customer.phone.startsWith('+')
        ? `+${state.customer.phoneCountryCode} ${state.customer.phone}`
        : state.customer.phone
      try {
        const res = await fetch('/api/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            locale,
            partnerRef: embedPartnerSlug ? { slug: embedPartnerSlug, channel: 'widget' } : readPartnerRef(),
            tourId,
            tourTitle: tour.title ?? '',
            date: state.selectedDate ?? '',
            ...(state.meetingPoint?.trim() && { meetingPoint: state.meetingPoint.trim() }),
            counts: {
              adult: state.counts.adult,
              child: state.counts.child,
              infant: state.counts.baby,
            },
            classId: isPrivate ? PRIVATE_TOUR_CLASS_ID : state.selectedClassKey ?? '',
            className: isPrivate
              ? PRIVATE_TOUR_CLASS_NAME
              : tour.ticketClasses?.find((c) => c.key === state.selectedClassKey)?.label ?? state.selectedClassKey ?? '',
            ...(selectedBoat && { privateBoatKey: selectedBoat.key }),
            ...(requiresFirstClassLoca && (state.firstClassLocas?.length ?? 0) > 0 && { firstClassLocas: state.firstClassLocas!.map((id) => id.trim().toUpperCase()) }),
            ...((state.selectedExtraKeys?.length ?? 0) > 0 && {
              selectedExtraKeys: state.selectedExtraKeys,
              ...(state.extraNotes && Object.keys(state.extraNotes).length > 0 && { extraNotes: state.extraNotes }),
              ...(state.extraQuantities && Object.keys(state.extraQuantities).length > 0 && {
                extraQuantities: state.extraQuantities,
              }),
            }),
            customer: {
              firstName: state.customer.firstName?.trim() ?? '',
              lastName: state.customer.lastName?.trim() ?? '',
              email: state.customer.email?.trim() ?? '',
              phone: phoneDisplay ?? '',
              note: state.customer.note?.trim() || undefined,
              whatsappOptIn: state.customer.whatsappOptIn !== false,
              ...(state.customer.gender === 'male' || state.customer.gender === 'female'
                ? { gender: state.customer.gender }
                : {}),
            },
            ...(state.mealPreferenceKey?.trim() && { mealPreference: { key: state.mealPreferenceKey.trim() } }),
            ...(!isPrivate && additionalTravelerSlotCount(state.counts) > 0 && {
              additionalTravelers: (state.additionalTravelers ?? []).map((t) => ({
                firstName: t.firstName?.trim() ?? '',
                lastName: t.lastName?.trim() ?? '',
                ...(t.gender === 'male' || t.gender === 'female' ? { gender: t.gender } : {}),
                ...(t.mealPreferenceKey?.trim() && { mealPreferenceKey: t.mealPreferenceKey.trim() }),
              })),
            }),
            ...(!isPrivate && state.counts.baby > 0 && {
              infantGenders: (state.infantGenders ?? []).filter((g) => g === 'male' || g === 'female'),
            }),
          }),
        })
        const text = await res.text()
        let data: {
          error?: string
          bookingId?: string
          accessToken?: string
          cashPayment?: boolean
          privateRequest?: boolean
          summary?: unknown
        } = {}
        try {
          data = text ? JSON.parse(text) : {}
        } catch {
          if (!res.ok) {
            setSubmitError(ui.serverError(res.status))
            setSubmitting(false)
            return
          }
        }
        if (!res.ok) {
          setSubmitError(data.error ?? ui.bookingSaveFailed(res.status))
          setSubmitting(false)
          return
        }
        if (!data.bookingId || !data.summary) {
          setSubmitError(ui.invalidServerResponse)
          setSubmitting(false)
          return
        }
        // Özel tur: ödeme yok — talep kaydedildi, teşekkür ekranı.
        if (data.privateRequest) {
          setPrivateRequestSent(true)
          setSubmitted(true)
          setSubmitting(false)
          return
        }
        const dateNorm = (state.selectedDate ?? '').slice(0, 10)
        const classKey = state.selectedClassKey ?? 'eco'
        const pax = state.counts.adult + state.counts.child + state.counts.baby
        if (dateNorm && classKey) {
          setOptimisticUsed((prev) => ({
            ...prev,
            [dateNorm]: {
              ...(prev?.[dateNorm] ?? {}),
              [classKey]: (prev?.[dateNorm]?.[classKey] ?? 0) + pax,
            },
          }))
        }

        const useCashPayment = Boolean(data.cashPayment || tour.cashPaymentEnabled)
        // Widget: iframe içinden bankaya gidilmez (3D Secure çerçevede engellenir);
        // misafir ödeme/onay sayfası için sitemize yönlendirilir.
        if (embedPartnerSlug) {
          const handoff: EmbedHandoff = useCashPayment
            ? { kind: 'cash', href: withLocalePath(locale, `/rezervasyon/onaylandi?bookingId=${encodeURIComponent(data.bookingId)}`) }
            : {
                kind: 'pay',
                href: withLocalePath(
                  locale,
                  `/odeme/${encodeURIComponent(data.bookingId)}?token=${encodeURIComponent(data.accessToken ?? '')}`
                ),
              }
          setEmbedHandoff(handoff)
          setSubmitted(true)
          setSubmitting(false)
          navigateEmbedTop(handoff.href)
          return
        }
        if (useCashPayment) {
          window.location.assign(
            withLocalePath(locale, `/rezervasyon/onaylandi?bookingId=${encodeURIComponent(data.bookingId)}`)
          )
          return
        }

        // Ödeme başlatma
        const payRes = await fetch('/api/payment/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bookingId: data.bookingId, ...invoice.payload }),
        })
        const payText = await payRes.text()
        let payData: { action?: string; fields?: Record<string, string>; error?: string } = {}
        try { payData = payText ? JSON.parse(payText) : {} } catch { /* ignore */ }

        if (!payRes.ok || !payData.action || !payData.fields) {
          setSubmitError(payData.error ?? 'Ödeme sayfası başlatılamadı. Lütfen tekrar deneyin.')
          setSubmitting(false)
          return
        }

        // Form bankaya submit edildi — tarayıcı sayfayı terk edene kadar overlay göstermek için
        // setSubmitting(false) ÇAĞIRILMAZ. Bileşen zaten unmount olacak.
        submitNestpayForm(payData.action, payData.fields)
        return
      } catch {
        setSubmitError(ui.connectionError)
        setSubmitting(false)
      }
    }
  }, [state, tour, canProceedStep1, canProceedStep2, canProceedStep3, goNext, ui, locale, isPrivate, embedPartnerSlug, selectedBoat, invoice.payload])

  const { ctaLabel, ctaDisabled } = useMemo(() => {
    let label: string
    if (state.step === 1) label = ui.continue
    else if (state.step === 2) label = selectedBoat ? ui.continueWithBoat(selectedBoat.name) : ui.continue
    else if (submitting) label = ui.processing
    else if (isPrivate) label = ui.privateTourSubmitCta
    else if (tour.cashPaymentEnabled) label = ui.confirmCashReservation
    else label = ui.toPayment

    let disabled: boolean
    if (state.step === 1) disabled = !canProceedStep1
    else if (state.step === 2) disabled = !canProceedStep2
    else if (state.step === 3) disabled = submitting || allPassengersAreMale(state)
    else disabled = false

    return { ctaLabel: label, ctaDisabled: disabled }
  }, [state.step, submitting, canProceedStep1, canProceedStep2, state, tour.cashPaymentEnabled, ui, isPrivate, selectedBoat])

  /** Adım göstergesi: tek fiyatta 2. adım "Ekstralar" olur ya da (ekstra yoksa) hiç gösterilmez. */
  const visibleSteps = [
    { step: 1, label: ui.guestCountTitle },
    ...(skipClassStep
      ? []
      : [{ step: 2, label: hasBoatStep ? ui.boatSelectTitle : singlePrice ? ui.extrasTitle : ui.classSelectTitle }]),
    { step: 3, label: ui.yourDetailsTitle },
  ]
  const visibleStepIndex = Math.max(1, visibleSteps.findIndex((s) => s.step === state.step) + 1)

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (variant === 'page') return
    if (e.target === e.currentTarget) handleClose()
  }

  if (!open) return null

  // Özel turda bankaya yönlendirme yok — düğme "İşleniyor…" gösterir.
  if (submitting && !isPrivate && !embedPartnerSlug) return <PaymentLoadingOverlay />

  const wizardPane = (
      <div
        ref={paneRef}
        className={`${styles.wizardModalPane} ${variant === 'page' ? styles.pagePane : ''}`}
        onClick={(e) => e.stopPropagation()}
        tabIndex={-1}
      >
        <header
          className={`${styles.wizardModalHeader} ${
            variant === 'page' ? styles.wizardModalHeaderPage : ''
          }`}
        >
          {pageTourTitle ? (
            <div className={styles.pageTourHeading}>
              <p className={styles.pageTourKicker}>{ui.modalTitle}</p>
              <h1 id="booking-wizard-title" className={styles.pageTourTitle}>
                {pageTourTitle}
              </h1>
            </div>
          ) : (
            <h1 id="booking-wizard-title" className={styles.wizardModalTitle}>
              {ui.modalTitle}
            </h1>
          )}
          {variant !== 'page' ? (
            <button
              type="button"
              className={`${styles.closeBtn} ${styles.wizardModalClose}`}
              onClick={handleClose}
              aria-label={ui.modalCloseAria}
            >
              <X className="w-5 h-5" />
            </button>
          ) : null}
        </header>

        <div className={styles.wizardModalStepArea} id="booking-wizard-desc">
          <p className={styles.wizardStepProgressMeta} aria-live="polite">
            {ui.stepProgressAria(visibleStepIndex, visibleSteps.length)}
          </p>
          <div
            className={styles.wizardStepper}
            role="progressbar"
            aria-valuenow={visibleStepIndex}
            aria-valuemin={1}
            aria-valuemax={visibleSteps.length}
            aria-label={ui.stepProgressAria(visibleStepIndex, visibleSteps.length)}
          >
            {visibleSteps.map(({ step: s, label }, index) => (
              <div key={s} className={styles.wizardStepperSegment}>
                <div className={styles.wizardStepColumn}>
                  <div
                    className={`${styles.stepCircle} ${
                      state.step > s
                        ? styles.stepCircleDone
                        : state.step === s
                          ? styles.stepCircleActive
                          : ''
                    }`}
                    aria-current={state.step === s ? 'step' : undefined}
                  >
                    {state.step > s ? <Check className="w-3.5 h-3.5" aria-hidden /> : index + 1}
                  </div>
                  <span
                    className={
                      state.step >= s ? styles.wizardStepLabelActive : styles.wizardStepLabel
                    }
                  >
                    {label}
                  </span>
                </div>
                {index < visibleSteps.length - 1 && (
                  <div
                    className={`${styles.wizardStepConnector} ${
                      state.step > s ? styles.wizardStepConnectorDone : ''
                    }`}
                    aria-hidden
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className={styles.wizardModalContent} key={submitted ? 'done' : state.step}>
          {submitted ? (
            <div
              className={privateRequestSent && !embedHandoff ? undefined : styles.card}
              style={{ padding: 28, maxWidth: privateRequestSent ? 520 : 420, margin: '0 auto' }}
            >
              {embedHandoff ? (
                <EmbedHandoffPanel handoff={embedHandoff} locale={locale} onNewBooking={handleClose} />
              ) : privateRequestSent ? (
                <div role="status" className={ticket.result}>
                  <Badge icon={Check} tone="green" />
                  <h2 className={ticket.title}>{ui.privateTourSuccessTitle}</h2>
                  <p className={ticket.lead}>{ui.privateTourSuccessBody}</p>
                  <Rows
                    rows={[
                      { label: confirmationUi.tourLabel, value: tour.title ?? '' },
                      { label: confirmationUi.dateLabel, value: state.selectedDate ? formatTicketDate(state.selectedDate, locale) : '' },
                      {
                        label: confirmationUi.guestsCount,
                        value: formatParticipantCountsLine(
                          { adult: state.counts.adult, child: state.counts.child, infant: state.counts.baby },
                          locale
                        ),
                      },
                    ]}
                  />
                  <div className={ticket.buttons}>
                    <button type="button" className={ticket.button} onClick={handleClose}>
                      {ui.close}
                    </button>
                  </div>
                </div>
              ) : bookingResult ? (
                <PaymentSuccessPanel
                  bookingId={bookingResult.bookingId}
                  accessToken={bookingResult.accessToken}
                  summary={bookingResult.summary}
                  doneButtonLabel={ui.close}
                  onDone={handleClose}
                  locale={locale}
                />
              ) : (
                <>
                  <p className={styles.successText} style={{ textAlign: 'center', margin: '0 0 16px' }}>
                    {ui.savingReservation}
                  </p>
                  <button type="button" className={styles.ctaButton} onClick={handleClose} style={{ width: '100%' }}>
                    {ui.close}
                  </button>
                </>
              )}
            </div>
          ) : (
            <>
              {state.step === 1 && singlePriceCapacityShort && (
                <p className={styles.errorText} style={{ marginBottom: 12 }} role="alert">
                  {ui.singlePriceCapacityShortage}
                </p>
              )}
              {state.step === 1 && Step1PeopleDate && (
                <Step1PeopleDate
                  tour={tour}
                  state={state}
                  maxPax={maxPax}
                  onUpdate={updateState}
                  onBack={goBack}
                  onNext={handleCta}
                  canProceed={canProceedStep1}
                  ctaLabel={ctaLabel}
                  ctaDisabled={ctaDisabled}
                  ui={ui}
                />
              )}
              {state.step === 2 && hasBoatStep && (
                <StepBoatSelect
                  boats={privateBoats}
                  state={state}
                  onUpdate={updateState}
                  onBack={goBack}
                  onNext={handleCta}
                  ctaLabel={ctaLabel}
                  ctaDisabled={ctaDisabled}
                  ui={ui}
                />
              )}
              {state.step === 2 && !hasBoatStep && Step2ClassSelect && (
                <Step2ClassSelect
                  tour={tour}
                  state={state}
                  onUpdate={updateState}
                  onPricingComputed={onPricingComputed}
                  onBack={goBack}
                  onNext={handleCta}
                  canProceed={canProceedStep2}
                  ctaLabel={ctaLabel}
                  ctaDisabled={ctaDisabled}
                  optimisticUsed={optimisticUsed}
                  availabilityFromParent={availability}
                  ui={ui}
                  singlePrice={singlePrice}
                />
              )}
              {state.step === 3 && Step3CustomerInfo && (
                <>
                  {submitError && (
                    <div className={styles.errorText} style={{ marginBottom: 12 }} role="alert">
                      {submitError}
                    </div>
                  )}
                  <Step3CustomerInfo
                    tour={tour}
                    state={state}
                    onUpdate={updateState}
                    onValidationChange={setStep3Valid}
                    onTermsAcceptanceChange={setStep3TermsAccepted}
                    onBack={goBack}
                    onNext={handleCta}
                    canProceed={canProceedStep3}
                    ctaLabel={ctaLabel}
                    ctaDisabled={ctaDisabled}
                    ui={ui}
                    invoice={invoice}
                    termsHref="https://cesmetekneturu.net/yasal/mesafeli-satis-sozlesmesi"
                    termsAndConditionsHref="https://cesmetekneturu.net/yasal/sartlar-ve-kosullar"
                  />
                </>
              )}
              {state.step === 1 && !Step1PeopleDate && (
                <div className={styles.card} style={{ padding: 24 }}>
                  <p className={styles.errorText}>{ui.stepLoadError}</p>
                </div>
              )}
              {state.step === 2 && !Step2ClassSelect && (
                <div className={styles.card} style={{ padding: 24 }}>
                  <p className={styles.errorText}>{ui.stepLoadError}</p>
                </div>
              )}
              {state.step === 3 && !Step3CustomerInfo && (
                <div className={styles.card} style={{ padding: 24 }}>
                  <p className={styles.errorText}>{ui.stepLoadError}</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
  )

  const modalContent = (
    <div
      className={
        variant === 'page'
          ? `${styles.pageOverlay} ${embedPartnerSlug ? styles.pageOverlayEmbed : ''}`
          : styles.modalOverlay
      }
      {...(variant === 'page'
        ? {}
        : {
            role: 'dialog' as const,
            'aria-modal': true,
            onClick: handleBackdropClick,
          })}
      aria-labelledby="booking-wizard-title"
      aria-describedby="booking-wizard-desc"
    >
      {variant === 'page' && embedPartnerSlug ? (
        // Widget: tur özeti sayfanın üstünde ayrıca gösteriliyor; burada yalnızca form.
        <div className={`${styles.pageLayout} ${styles.pageLayoutEmbed}`}>{wizardPane}</div>
      ) : variant === 'page' ? (
        <div className={styles.pageLayout}>
          <ReservationTourSnapshot tour={tour} locale={locale} />
          {wizardPane}
        </div>
      ) : (
        wizardPane
      )}
    </div>
  )

  if (variant === 'page') return modalContent
  if (!portalEl) return null
  return createPortal(modalContent, portalEl)
}
