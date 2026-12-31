'use client'

import { useEffect, useRef, useState } from 'react'
import Script from 'next/script'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { formatPhoneNumberIntl, isPossiblePhoneNumber, parsePhoneNumber } from 'react-phone-number-input'
import { ArrowRight, Check, ChevronLeft, Mail, MessageSquare, Pencil, Phone, UserRound, X } from 'lucide-react'
import YachtCalendar, { type YachtCalendarRange } from '@/components/yacht/YachtCalendar'
import YachtRentalModeTabs from '@/components/yacht/YachtRentalModeTabs'
import ReservationTicket from '@/components/booking/ReservationTicket'
import FloatingInput from '@/components/ui/FloatingInput'
import FloatingTextarea from '@/components/ui/FloatingTextarea'
import PhoneField from '@/components/ui/PhoneField'
import { yachtTypeLabel, type YachtRentalDocument } from '@/lib/yachtTypes'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi, type YachtUi } from '@/lib/i18n/yachtUi'
import { readPartnerRef } from '@/lib/partner/attribution'
import { isValidOvernightRange, overnightNights, type YachtRentalMode } from '@/lib/yachtRentalModes'
import { yachtDailyUnitPrice, yachtOvernightStayTotal } from '@/lib/yachtCalendarPricing'
import booking from '@/components/booking/booking.module.css'
import styles from './YachtInquiryModal.module.css'

type Step = 1 | 2 | 3

interface YachtInquiryModalProps {
  open: boolean
  onClose: () => void
  /** Açılışta hangi adım: 1 = kişi sayısı ve tarih, 2 = iletişim bilgileri */
  initialStep: 1 | 2
  yacht: YachtRentalDocument
  locale?: SiteLocale
  rentalMode: YachtRentalMode
  onRentalModeChange: (m: YachtRentalMode) => void
  showRentalModeTabs: boolean
  blockedDates?: string[]
  selectionMode: 'single' | 'range'
  selectedDate: string | null
  onSelectDate: (d: string) => void
  overnightRange: YachtCalendarRange
  onOvernightRangeChange: (v: YachtCalendarRange) => void
  guestCount: number
  onGuestCountChange: (n: number) => void
  maxGuests: number
  resolveDayPrice?: (iso: string) => number | undefined
}

/** Misafir sayacı satırı (tur sihirbazındaki "Yetişkin / 11–99 yaş" düzeni). */
const GUEST_ROW: Record<SiteLocale, { label: string; max: (n: number) => string }> = {
  tr: { label: 'Misafir', max: (n) => `En fazla ${n} kişi` },
  en: { label: 'Guests', max: (n) => `Up to ${n} guests` },
  de: { label: 'Gäste', max: (n) => `Bis zu ${n} Gäste` },
  ru: { label: 'Гости', max: (n) => `До ${n} гостей` },
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script'
const TURNSTILE_SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js'

const contactSchema = (ui: YachtUi) =>
  z.object({
    firstName: z.string().trim().min(1, ui.validationFirstNameRequired),
    lastName: z.string().trim().min(1, ui.validationLastNameRequired),
    email: z.string().trim().email(ui.validationEmailInvalid),
    phone: z.string().refine((v) => isPossiblePhoneNumber(v), ui.validationPhoneRequired),
    message: z.string().trim(),
  })

type Contact = z.infer<ReturnType<typeof contactSchema>>

/** "19 May 2027"; aralıkta "15 Oca – 18 Oca 2027". */
function shortDate(iso: string, ui: YachtUi, withYear = true): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(ui.dateLocale, {
    day: 'numeric',
    month: 'short',
    ...(withYear && { year: 'numeric' }),
  })
}

/**
 * Yat rezervasyon penceresi: kişi sayısı ve tarih → bilgiler → kontrol et ve gönder.
 * Yalnızca rezervasyonu yapan kişinin bilgileri alınır. Ödeme alınmaz: müsaitlik
 * sistemde tutulmadığı için talep `/api/yacht-inquiry`ye gider, ekip onaylar.
 */
export default function YachtInquiryModal({
  open,
  onClose,
  initialStep,
  yacht,
  locale = 'tr',
  rentalMode,
  onRentalModeChange,
  showRentalModeTabs,
  blockedDates,
  selectionMode,
  selectedDate,
  onSelectDate,
  overnightRange,
  onOvernightRangeChange,
  guestCount,
  onGuestCountChange,
  maxGuests,
  resolveDayPrice,
}: YachtInquiryModalProps) {
  const ui = getYachtUi(locale)
  const guestRow = GUEST_ROW[locale]
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || ''

  const [step, setStep] = useState<Step>(initialStep)
  const [status, setStatus] = useState<'idle' | 'sending' | 'success'>('idle')
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileInstance | null>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    getValues,
  } = useForm<Contact>({
    resolver: zodResolver(contactSchema(ui)),
    defaultValues: { firstName: '', lastName: '', email: '', phone: '', message: '' },
  })
  const phone = watch('phone')

  useEffect(() => {
    if (!open) return
    setStep(initialStep)
    setStatus('idle')
    setSubmitError(null)
  }, [open, initialStep])

  // Adım değişince içerik baştan başlar; klavye odağı da içeriğe geçer.
  useEffect(() => {
    if (!open) return
    contentRef.current?.scrollTo(0, 0)
    contentRef.current?.focus({ preventScroll: true })
  }, [open, step, status])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  const { checkIn, checkOut } = overnightRange
  const stay = checkIn && checkOut && isValidOvernightRange({ checkIn, checkOut }) ? { checkIn, checkOut } : null
  const nights = stay ? overnightNights(stay.checkIn, stay.checkOut) : null
  const overnight = rentalMode === 'overnight'

  const total = overnight
    ? stay
      ? yachtOvernightStayTotal(yacht, stay.checkIn, stay.checkOut)
      : undefined
    : selectedDate
      ? yachtDailyUnitPrice(yacht, selectedDate)
      : undefined

  /** Tarih adımında eksik olan şey; null ise devam edilebilir. */
  const missing = overnight
    ? !checkIn
      ? ui.pickStartCta
      : !stay
        ? ui.pickEndCta
        : total == null
          ? ui.priceMissingCta
          : null
    : selectedDate
      ? null
      : ui.pickStartCta

  const dateLabel = overnight
    ? stay && `${shortDate(stay.checkIn, ui, false)} – ${shortDate(stay.checkOut, ui)}`
    : selectedDate && shortDate(selectedDate, ui)

  const place = yacht.departurePoint?.trim() || yacht.marina?.trim() || yacht.locationTitle?.trim() || null

  const submit = async (data: Contact) => {
    if (missing) {
      setStep(1)
      return
    }
    if (siteKey && !turnstileToken) {
      setSubmitError(ui.turnstileRequired)
      return
    }
    setStatus('sending')
    setSubmitError(null)
    let error: string | null = null
    try {
      const res = await fetch('/api/yacht-inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partnerRef: readPartnerRef(),
          yachtSlug: yacht.slug,
          yachtName: yacht.name,
          location: [yacht.locationTitle, yacht.marina].filter(Boolean).join(' · ') || undefined,
          rentalType: rentalMode,
          date: overnight ? stay?.checkIn : selectedDate,
          checkIn: overnight ? stay?.checkIn : undefined,
          checkOut: overnight ? stay?.checkOut : undefined,
          nights: overnight ? nights : undefined,
          guestCount,
          ...data,
          // "0532…" yazılsa da uluslararası biçimde gider (+90532…).
          phone: parsePhoneNumber(data.phone)?.number ?? data.phone,
          priceFrom: total,
          currency: yacht.currency ?? undefined,
          turnstileToken: turnstileToken ?? undefined,
        }),
      })
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string }
        error = json.error ?? ui.submitFailed
      }
    } catch {
      error = ui.connectionError
    }
    // Doğrulama kodu tek kullanımlık; her denemeden sonra yenilenir.
    setTurnstileToken(null)
    turnstileRef.current?.reset()
    setSubmitError(error)
    setStatus(error ? 'idle' : 'success')
  }

  const steps: { s: Step; label: string }[] = [
    { s: 1, label: ui.step1Label },
    { s: 2, label: ui.step2Label },
    { s: 3, label: ui.step3Label },
  ]

  const heading = (text: string) => (
    <div className={booking.sectionHeaderPlain}>
      <h3 className={booking.sectionTitlePlain}>{text}</h3>
    </div>
  )

  const ticket = (
    <div className={booking.sectionFlat}>
      {heading(ui.summaryTitle)}
      <ReservationTicket
        ui={ui}
        tourTitle={yacht.name}
        durationText={yachtTypeLabel(yacht.yachtType, locale)}
        meetingLocation={place}
        guestLines={[{ label: String(guestCount) }]}
        dateLabel={dateLabel || null}
        timeLabel={dateLabel ? (nights ? ui.summaryNights(nights) : ui.summaryOneDay) : null}
        timeSrLabel={ui.summaryDuration}
        totalValue={total ?? null}
        pricePendingText={ui.priceOnRequest}
        skeleton
      />
    </div>
  )

  const backButton = (to: Step) => (
    <button type="button" className={booking.stepBtnBack} onClick={() => setStep(to)}>
      <ChevronLeft width={16} height={16} aria-hidden />
      {ui.backButton}
    </button>
  )

  const contact = getValues()
  const contactRows = [
    { icon: UserRound, text: `${contact.firstName} ${contact.lastName}` },
    { icon: Mail, text: contact.email, note: ui.emailReplyNote },
    { icon: Phone, text: formatPhoneNumberIntl(contact.phone) || contact.phone },
    ...(contact.message.trim() ? [{ icon: MessageSquare, text: contact.message.trim() }] : []),
  ]

  return (
    <div
      className={`${booking.modalOverlay} ${styles.overlay}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="yacht-inquiry-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className={`${booking.wizardModalPane} ${styles.pane}`}>
        <header className={booking.wizardModalHeader}>
          <h2 id="yacht-inquiry-modal-title" className={booking.wizardModalTitle}>
            {yacht.name} - {ui.inquiryModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={`${booking.closeBtn} ${booking.wizardModalClose}`}
            aria-label={ui.modalCloseAria}
          >
            <X className="w-5 h-5" aria-hidden />
          </button>
        </header>

        {status !== 'success' && (
          <div className={booking.wizardModalStepArea}>
            <div
              className={booking.wizardStepper}
              role="progressbar"
              aria-valuenow={step}
              aria-valuemin={1}
              aria-valuemax={steps.length}
              aria-label={ui.stepAria(step, steps.length)}
            >
              {steps.map(({ s, label }) => (
                <div key={s} className={booking.wizardStepperSegment}>
                  <div className={booking.wizardStepColumn}>
                    <div
                      className={`${booking.stepCircle} ${
                        step > s ? booking.stepCircleDone : step === s ? booking.stepCircleActive : ''
                      }`}
                      aria-current={step === s ? 'step' : undefined}
                    >
                      {step > s ? <Check aria-hidden /> : s}
                    </div>
                    <span className={step >= s ? booking.wizardStepLabelActive : booking.wizardStepLabel}>{label}</span>
                  </div>
                  {s < steps.length && (
                    <div
                      className={`${booking.wizardStepConnector} ${step > s ? booking.wizardStepConnectorDone : ''}`}
                      aria-hidden
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className={`${booking.wizardModalContent} ${styles.content}`} ref={contentRef} tabIndex={-1}>
          {status === 'success' ? (
            <div className={styles.success} role="status">
              <span className={styles.successIcon} aria-hidden>
                <Check width={26} height={26} strokeWidth={2.5} />
              </span>
              <p>{ui.submitSuccess}</p>
              <button type="button" className={booking.stepBtnPrimary} onClick={onClose}>
                {ui.modalCloseAria}
              </button>
            </div>
          ) : step === 1 ? (
            <div className={booking.stepContent}>
              <div className={booking.sectionFlat}>
                {showRentalModeTabs && (
                  <YachtRentalModeTabs value={rentalMode} onChange={onRentalModeChange} locale={locale} />
                )}
                {heading(ui.guestCountLabel)}
                <div className={booking.counterRow}>
                  <div>
                    <div className={booking.counterLabel}>{guestRow.label}</div>
                    <div className={booking.counterSub}>{guestRow.max(maxGuests)}</div>
                  </div>
                  <div className={booking.counterControls}>
                    <button
                      type="button"
                      className={booking.counterBtn}
                      aria-label={ui.decreaseAria}
                      disabled={guestCount <= 1}
                      onClick={() => onGuestCountChange(guestCount - 1)}
                    >
                      −
                    </button>
                    <span className={booking.counterValue} aria-live="polite">
                      {guestCount}
                    </span>
                    <button
                      type="button"
                      className={`${booking.counterBtn} ${booking.counterBtnPlus}`}
                      aria-label={ui.increaseAria}
                      disabled={guestCount >= maxGuests}
                      onClick={() => onGuestCountChange(guestCount + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className={booking.sectionFlat}>
                <YachtCalendar
                  blockedDates={blockedDates}
                  selectionMode={selectionMode}
                  selectedDate={selectedDate}
                  onSelectDate={onSelectDate}
                  rangeValue={overnightRange}
                  onRangeChange={onOvernightRangeChange}
                  resolveDayPrice={resolveDayPrice}
                  locale={locale}
                  title={overnight ? ui.rangeHeading : ui.datesHeading}
                  sectionTitle
                />
              </div>

              {ticket}

              <div className={booking.ctaSection}>
                <button
                  type="button"
                  className={`${booking.stepBtnPrimary} ${styles.cta}`}
                  disabled={missing != null}
                  onClick={() => setStep(2)}
                >
                  {missing ?? ui.continueButton}
                  {!missing && <ArrowRight width={16} height={16} aria-hidden />}
                </button>
              </div>
            </div>
          ) : step === 2 ? (
            <form className={booking.stepContent} onSubmit={handleSubmit(() => setStep(3))} noValidate>
              <div className={`${booking.sectionFlat} ${booking.customerForm}`}>
                {heading(ui.contactHeading)}
                <div className={styles.fields}>
                  <FloatingInput
                    label={ui.labelFirstName}
                    autoComplete="given-name"
                    error={errors.firstName?.message}
                    {...register('firstName')}
                  />
                  <FloatingInput
                    label={ui.labelLastName}
                    autoComplete="family-name"
                    error={errors.lastName?.message}
                    {...register('lastName')}
                  />
                  <FloatingInput
                    label={ui.labelEmail}
                    type="email"
                    autoComplete="email"
                    error={errors.email?.message}
                    {...register('email')}
                  />
                  <PhoneField
                    label={ui.labelPhone}
                    name="phone"
                    value={phone}
                    onChange={(v) => setValue('phone', v ?? '', { shouldValidate: Boolean(errors.phone) })}
                    error={errors.phone?.message}
                    defaultCountry="TR"
                  />
                  <FloatingTextarea label={ui.labelMessage} rows={4} {...register('message')} />
                </div>
              </div>
              <div className={booking.ctaSection}>
                <div className={booking.stepActionsRow}>
                  <button type="submit" className={booking.stepBtnPrimary}>
                    {ui.toReviewButton}
                    <ArrowRight width={16} height={16} aria-hidden />
                  </button>
                  {backButton(1)}
                </div>
              </div>
            </form>
          ) : (
            <div className={booking.stepContent}>
              {ticket}

              <div className={booking.sectionFlat}>
                <div className={styles.detailsHeader}>
                  {heading(ui.reviewDetailsHeading)}
                  <button type="button" className={styles.editBtn} onClick={() => setStep(2)}>
                    <Pencil width={15} height={15} aria-hidden />
                    {ui.editButton}
                  </button>
                </div>
                <ul className={styles.rows}>
                  {contactRows.map(({ icon: Icon, text, note }) => (
                    <li key={text} className={styles.row}>
                      <Icon className={styles.rowIcon} strokeWidth={1.75} aria-hidden />
                      <span>
                        {text}
                        {note && <small>{note}</small>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={booking.sectionFlat}>
                {heading(ui.paymentHeading)}
                <p className={styles.note}>{ui.paymentNote}</p>
                {siteKey && (
                  <div className={styles.verify}>
                    <Script id={TURNSTILE_SCRIPT_ID} src={TURNSTILE_SCRIPT_URL} strategy="afterInteractive" />
                    <Turnstile
                      ref={turnstileRef}
                      siteKey={siteKey}
                      onSuccess={setTurnstileToken}
                      onExpire={() => setTurnstileToken(null)}
                      onError={() => setTurnstileToken(null)}
                      options={{ theme: 'light', size: 'normal' }}
                      injectScript={false}
                    />
                  </div>
                )}
                {submitError && (
                  <p className={styles.error} role="alert">
                    {submitError}
                  </p>
                )}
              </div>

              <div className={booking.ctaSection}>
                <div className={booking.stepActionsRow}>
                  <button
                    type="button"
                    className={`${booking.stepBtnPrimary} ${styles.cta}`}
                    disabled={status === 'sending' || (Boolean(siteKey) && !turnstileToken)}
                    onClick={handleSubmit(submit, () => setStep(2))}
                  >
                    {status === 'sending' ? ui.sending : ui.submitButton}
                    {status !== 'sending' && <ArrowRight width={16} height={16} aria-hidden />}
                  </button>
                  {backButton(2)}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
