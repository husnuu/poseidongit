'use client'

import { useCallback, useMemo, useState } from 'react'
import Link from 'next/link'
import { Armchair, CalendarClock, CalendarX2, ChevronRight, MapPin, Ship, Ticket, Undo2, User, Users, UtensilsCrossed } from 'lucide-react'
import ChangeDateInline from '@/components/booking-confirmation/ChangeDateInline'
import RefundDialog from '@/components/booking-confirmation/RefundDialog'
import { Badge, Heading, HelpContacts, Intro, Pair, Rows, TourPhoto, type HelpContact } from '@/components/booking-confirmation/TicketParts'
import { getBookingConfirmationUi } from '@/components/booking-confirmation/bookingConfirmationUi'
import styles from '@/components/booking-confirmation/Ticket.module.css'
import { ticketPagePath } from '@/lib/siteUrls'
import { withLocalePath } from '@/lib/i18n/paths'
import { isYachtDepositBooking } from '@/lib/yachtDepositBooking'
import type { SiteLocale } from '@/lib/i18n/config'
import { formatParticipantCountsLine } from '@/lib/i18n/bookingFlowLocale'
import { formatMoney } from '@/lib/money'
import { formatTicketDate } from '@/lib/voucher/formatTicketDate'
import {
  computeRefundEligibility,
  refundEligibilityMessage,
  REFUND_REQUEST_MIN_HOURS,
} from '@/lib/bookings/refundEligibility'

type Booking = {
  id: string
  reference: string
  status: string
  tourId?: string
  tourTitle: string
  tourPhotoUrl?: string
  date: string
  time?: string
  meetingPoint?: string
  mealPreference?: { key: string; label: string; counts?: Array<{ key: string; label: string; count: number }> }
  classId?: string
  className: string
  firstClassLocas?: string[]
  totalPrice: number
  currency: string
  counts: { adult: number; child: number; infant: number }
  customer: { firstName: string; lastName: string; email: string }
  additionalTravelers?: { firstName: string; lastName: string; mealPreference?: { key: string; label: string } }[]
  canCancel: boolean
  hoursUntilTour: number | null
  accessToken?: string
  paymentStatus?: string
  nestpayTransId?: string
  paidNow?: number
  refundStatus?: string | null
  refundAmount?: number | null
  refundRequestedAt?: string | null
}

export default function ManageBookingClient({
  initialBookingId,
  locale = 'tr',
  contact,
}: {
  initialBookingId: string
  locale?: SiteLocale
  contact: HelpContact
}) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [booking, setBooking] = useState<Booking | null | 'cancelled'>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [showRefundModal, setShowRefundModal] = useState(false)
  const [changeDateOpen, setChangeDateOpen] = useState(false)

  const totalPax =
    booking && booking !== 'cancelled'
      ? (booking as Booking).counts.adult + (booking as Booking).counts.child + (booking as Booking).counts.infant
      : 0

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!initialBookingId.trim() || !email.trim()) return
      setLoading(true)
      setError(null)
      setBooking(null)
      try {
        const res = await fetch(
          `/api/booking?bookingId=${encodeURIComponent(initialBookingId)}&email=${encodeURIComponent(email.trim())}`
        )
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          setError(data.error || 'Rezervasyon yüklenemedi.')
          return
        }
        if (data.cancelled) {
          setBooking('cancelled')
          return
        }
        setBooking(data.booking)
      } catch {
        setError('Bağlantı hatası.')
      } finally {
        setLoading(false)
      }
    },
    [initialBookingId, email]
  )

  const refundEligibility = useMemo(() => {
    if (!booking || booking === 'cancelled') return null
    const b = booking as Booking
    return computeRefundEligibility(b.date, b.time)
  }, [booking])

  const isOnlinePaid = useMemo(() => {
    if (!booking || booking === 'cancelled') return false
    const b = booking as Booking
    return b.paymentStatus === 'paid' && !!b.nestpayTransId?.trim()
  }, [booking])

  const refundAlreadyRequested = useMemo(() => {
    if (!booking || booking === 'cancelled') return false
    const status = (booking as Booking).refundStatus
    return !!status && status !== 'request_rejected' && status !== 'refund_failed'
  }, [booking])

  const canRequestRefund =
    isOnlinePaid && !refundAlreadyRequested && refundEligibility?.eligible === true

  const ui = getBookingConfirmationUi('tr')
  const shortCode = initialBookingId.length > 12 ? initialBookingId.slice(0, 8).toUpperCase() : initialBookingId

  const help = (
    <>
      <section className={styles.section}>
        <Heading locale="tr">{ui.needHelpTitle}</Heading>
        <p style={{ marginTop: 10 }}>{ui.helpText}</p>
        <HelpContacts contact={contact} />
      </section>
      <p className={styles.home}>
        <Link href={withLocalePath(locale, '/')} className={styles.link}>
          Ana sayfaya dön
        </Link>
      </p>
    </>
  )

  if (booking === 'cancelled') {
    return (
      <div className={styles.page}>
        <Intro title={ui.cancelledTitle} text={ui.cancelledSubtitle}>
          <Badge icon={CalendarX2} />
        </Intro>
        {help}
      </div>
    )
  }

  if (!booking) {
    return (
      <div className={styles.page}>
        <Intro
          title="Rezervasyonunuzu yönetin"
          text={
            initialBookingId
              ? 'Biletinizi görmek, tarihinizi değiştirmek veya iade talebi göndermek için rezervasyonda kullandığınız e-posta adresini girin.'
              : 'Bu sayfayı açmak için rezervasyon e-postanızdaki “Rezervasyonu yönet” bağlantısını kullanın. E-postayı bulamıyorsanız bize yazın.'
          }
        />
        {initialBookingId ? (
          <form onSubmit={handleSubmit} style={{ marginTop: 28 }}>
            <Rows rows={[{ label: 'Rezervasyon kodu', value: shortCode, icon: Ticket }]} />
            <label className={styles.field} style={{ marginTop: 20 }}>
              E-posta adresi
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@eposta.com"
                className={styles.input}
              />
            </label>
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <div className={styles.buttons}>
              <button type="submit" disabled={loading} className={styles.button}>
                {loading ? 'Yükleniyor…' : 'Rezervasyonu görüntüle'}
              </button>
            </div>
          </form>
        ) : null}
        {help}
      </div>
    )
  }

  const travelers = booking.additionalTravelers ?? []
  const meals = (booking.mealPreference?.counts ?? []).filter((x) => x.count > 0)
  const mealLine = meals.length > 0 ? meals.map((x) => `${x.label} × ${x.count}`).join(', ') : booking.mealPreference?.label?.trim() ?? ''
  const classLine = [booking.className, booking.firstClassLocas?.join(', ')].filter(Boolean).join(' · ')
  const weekday = /^\d{4}-\d{2}-\d{2}/.test(booking.date)
    ? new Date(`${booking.date.slice(0, 10)}T12:00:00Z`).toLocaleDateString('tr-TR', { weekday: 'long', timeZone: 'UTC' })
    : ''
  // Kapora henüz ödenmediyse (beklemede ve tutar > 0) "ödenen" gibi gösterme; kapıda ödemeli kayıtlar paid_now = 0 ile açılır.
  const paidNow = booking.paidNow ?? 0
  const paymentSettled = booking.status === 'paid' || booking.status === 'confirmed' || booking.paidNow === 0
  const remainingCash = booking.paidNow != null && paymentSettled ? Math.max(0, booking.totalPrice - paidNow) : 0

  const refundText = !isOnlinePaid
    ? ui.refundNotOnlinePaidText
    : refundAlreadyRequested
      ? ui.refundAlreadyRequestedNotice
      : canRequestRefund
        ? `Tur kalkışına ${REFUND_REQUEST_MIN_HOURS} saat kalana kadar gönderebilirsiniz.`
        : (refundEligibility && refundEligibilityMessage(refundEligibility)) || 'Bu rezervasyon için iade talebi gönderilemez.'

  return (
    <div className={styles.page}>
      <Intro
        title="Rezervasyonunuz"
        text="Biletinizi açabilir, tarihinizi değiştirebilir veya iade talebi gönderebilirsiniz."
        pill={booking.status === 'paid' || booking.status === 'confirmed' ? undefined : 'Onay bekliyor'}
      />
      <TourPhoto src={booking.tourPhotoUrl} alt={booking.tourTitle} />
      <Pair
        items={[
          { label: 'Tarih', value: formatTicketDate(booking.date), sub: weekday },
          { label: 'Kalkış', value: booking.time || '—' },
        ]}
      />
      <div className={styles.buttons}>
        <a
          href={withLocalePath(locale, ticketPagePath(booking.id, booking.accessToken))}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.button}
        >
          Biletimi görüntüle
        </a>
      </div>

      <section className={styles.section}>
        <Heading locale="tr">Rezervasyon bilgileri</Heading>
        <Rows
          rows={[
            { label: 'Rezervasyon kodu', value: booking.reference, icon: Ticket },
            { label: 'Tur', value: booking.tourTitle, icon: Ship },
            { label: 'Rezervasyon sahibi', value: `${booking.customer.firstName} ${booking.customer.lastName}`.trim(), icon: User },
            travelers.length > 0 && {
              label: 'Diğer misafirler',
              value: travelers.map((t, i) => (
                <div key={i}>
                  {t.firstName} {t.lastName}
                  {t.mealPreference?.label?.trim() ? <span className={styles.small}> · {t.mealPreference.label.trim()}</span> : null}
                </div>
              )),
              icon: Users,
            },
            { label: 'Kişi sayısı', value: formatParticipantCountsLine(booking.counts, 'tr'), icon: Users },
            { label: 'Sınıf', value: classLine, icon: Armchair },
            { label: 'Yemek tercihi', value: mealLine, icon: UtensilsCrossed },
            { label: 'Buluşma noktası', value: booking.meetingPoint ?? '', icon: MapPin },
            { label: 'Toplam tutar', value: formatMoney(booking.totalPrice, booking.currency), big: remainingCash <= 0 },
            remainingCash > 0 && paidNow > 0 && { label: 'Ödenen kapora', value: formatMoney(paidNow, booking.currency) },
            remainingCash > 0 && {
              label: isYachtDepositBooking({ tour_id: booking.tourId })
                ? 'Kalan tutar (nakit)'
                : paidNow > 0
                  ? 'Kalan (kapıda nakit)'
                  : 'Kapıda nakit ödenecek',
              value: formatMoney(remainingCash, booking.currency),
              big: true,
            },
          ]}
        />
      </section>

      <section className={styles.section}>
        <Heading locale="tr">Değişiklik ve iade</Heading>
        {success ? (
          <p className={styles.success} role="status">
            {success}
          </p>
        ) : null}
        <div style={{ marginTop: 6 }}>
          <div className={styles.actionItem}>
            {refundAlreadyRequested ? (
              <div className={styles.action}>
                <CalendarClock strokeWidth={1.75} aria-hidden />
                <span className={styles.actionText}>
                  <strong>{ui.changeDate}</strong>
                  İade süreciniz devam ettiği için tarih değiştirilemez.
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setChangeDateOpen((open) => !open)}
                aria-expanded={changeDateOpen}
                className={styles.action}
              >
                <CalendarClock strokeWidth={1.75} aria-hidden />
                <span className={styles.actionText}>
                  <strong>{ui.changeDate}</strong>
                  {ui.changeDateDesc}
                </span>
                <ChevronRight className={styles.chevron} aria-hidden />
              </button>
            )}
            {changeDateOpen && (
              <ChangeDateInline
                bookingId={booking.id}
                email={booking.customer.email}
                tourId={booking.tourId ?? ''}
                classId={booking.classId ?? ''}
                className={booking.className}
                currentDate={booking.date}
                currentFirstClassLocas={booking.firstClassLocas ?? []}
                totalPax={totalPax}
                refundStatus={booking.refundStatus ?? null}
                locale={locale}
                onCancel={() => setChangeDateOpen(false)}
                onSuccess={(newDate, newFirstClassLocas) => {
                  setBooking((prev) => {
                    if (!prev || prev === 'cancelled') return prev
                    return {
                      ...prev,
                      date: newDate,
                      ...(newFirstClassLocas && newFirstClassLocas.length > 0 ? { firstClassLocas: newFirstClassLocas } : {}),
                    }
                  })
                  setChangeDateOpen(false)
                  setSuccess('Rezervasyon tarihiniz güncellendi.')
                }}
              />
            )}
          </div>
          <div className={styles.actionItem}>
            {canRequestRefund ? (
              <button type="button" onClick={() => setShowRefundModal(true)} className={styles.action}>
                <Undo2 strokeWidth={1.75} aria-hidden />
                <span className={styles.actionText}>
                  <strong>{ui.requestRefund}</strong>
                  {refundText}
                </span>
                <ChevronRight className={styles.chevron} aria-hidden />
              </button>
            ) : (
              <div className={`${styles.action} ${refundAlreadyRequested ? styles.actionWaiting : ''}`}>
                <Undo2 strokeWidth={1.75} aria-hidden />
                <span className={styles.actionText}>
                  <strong>{ui.requestRefund}</strong>
                  {refundText}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {help}

      {showRefundModal && (
        <RefundDialog
          bookingId={booking.id}
          email={booking.customer.email}
          ui={ui}
          onClose={() => setShowRefundModal(false)}
          onSent={(message) => {
            setShowRefundModal(false)
            setChangeDateOpen(false)
            setBooking((prev) => (!prev || prev === 'cancelled' ? prev : { ...prev, refundStatus: 'requested' }))
            setSuccess(message)
          }}
        />
      )}
    </div>
  )
}
