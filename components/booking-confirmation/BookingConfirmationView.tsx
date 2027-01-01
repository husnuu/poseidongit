'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Backpack,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CalendarX2,
  ChevronRight,
  CircleAlert,
  LifeBuoy,
  Undo2,
  UtensilsCrossed,
  Wine,
} from 'lucide-react'
import TourMeetingMap from '@/components/tour/TourMeetingMap'
import type { BookingConfirmationData } from '@/lib/bookingConfirmation'
import { additionalTravelerSlotCount } from '@/lib/bookingAdditionalTravelers'
import { formatMoney } from '@/lib/money'
import { getBookingConfirmationUi } from './bookingConfirmationUi'
import BoardingPassModal from './BoardingPassModal'
import ChangeDateInline from './ChangeDateInline'
import EditGuestInfoInline from './EditGuestInfoInline'
import BarMenuModal from './BarMenuModal'
import RefundDialog from './RefundDialog'
import { Badge, Feature, Heading, HelpContacts, Intro, Pair, Rows, StatusScreen, TourPhoto } from './TicketParts'
import styles from './Ticket.module.css'

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.5 6.1 29.5 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.6 15.9 18.9 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.5 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.4 0 10.3-2.1 14-5.5l-6.5-5.5c-2 1.5-4.6 2.5-7.5 2.5-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.6 39.6 16.3 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.5 5.5C39.9 37 44 31.5 44 24c0-1.3-.1-2.7-.4-3.5z"
      />
    </svg>
  )
}

/** Onay sayfası ve bilet sayfası (`ticketPage`): aynı içerik; bilet sayfasında "Biletimi görüntüle" gereksizdir. */
export default function BookingConfirmationView({ data, ticketPage = false }: { data: BookingConfirmationData; ticketPage?: boolean }) {
  const { locale, isCancelled: cancelled } = data
  const ui = getBookingConfirmationUi(locale)
  const router = useRouter()
  const [refundStatus, setRefundStatus] = useState(data.refundStatus)
  const [refundMessage, setRefundMessage] = useState<string | null>(null)
  const [refundOpen, setRefundOpen] = useState(false)
  const [passOpen, setPassOpen] = useState(false)
  const [barOpen, setBarOpen] = useState(false)
  const [panel, setPanel] = useState<'calendar' | 'date' | 'guests' | null>(null)
  const [notice, setNotice] = useState<{ at: 'guests' | 'manage'; text: string } | null>(null)

  const toggle = (name: NonNullable<typeof panel>) => {
    setNotice(null)
    setPanel((open) => (open === name ? null : name))
  }

  if (data.isFailed) {
    return (
      <StatusScreen
        icon={CircleAlert}
        tone="red"
        title={ui.failedTitle}
        text={ui.failedSubtitle}
        action={{ label: ui.backHome, href: data.homeUrl }}
      />
    )
  }

  const money = (amount: number) => formatMoney(amount, data.currency, locale)
  const depositOnly = data.isPaid && data.hasDepositRemaining
  const refundRequested = !!refundStatus && refundStatus !== 'request_rejected' && refundStatus !== 'refund_failed'
  const canRequestRefund = data.isOnlinePaid && !refundRequested && data.refundWindowOpen
  const refundText = refundRequested
    ? refundMessage ?? ui.refundAlreadyRequestedNotice
    : !data.isOnlinePaid
      ? ui.refundNotOnlinePaidText
      : data.refundWindowOpen && data.refundDeadlineLabel
        ? ui.refundPolicyText(data.refundDeadlineLabel)
        : ui.refundWindowClosedText

  const [title, subtitle] = cancelled
    ? [ui.cancelledTitle, ui.cancelledSubtitle]
    : data.isPaid
      ? [ui.paidTitle(data.customerFirstName), depositOnly ? ui.depositSubtitle : ui.paidSubtitle]
      : data.isPendingCash
        ? [ui.pendingCashTitle(data.customerFirstName), ui.pendingCashSubtitle]
        : [ui.pendingTitle(data.customerFirstName), ui.pendingSubtitle]
  const pill = cancelled || data.isPaid ? undefined : data.isPendingCash ? ui.cashDueBadge : ui.pendingBadge

  const classLine = [data.className, data.firstClassLocas.join(', ')].filter(Boolean).join(' · ')
  const ticketLines: [string, string][] = [
    [ui.tourLabel, data.tourTitle],
    [ui.reservationOwner, data.guests[0]?.name ?? '—'],
    [ui.guestsCount, data.guestsLine],
    [ui.classLabel, classLine],
  ]
  const onBoard = !cancelled && !data.isYachtDeposit

  return (
    <div className={styles.page}>
      <Intro title={title} text={subtitle} pill={pill}>
        {cancelled ? <Badge icon={CalendarX2} /> : null}
      </Intro>

      {cancelled ? null : <TourPhoto src={data.tourPhotoUrl} alt={data.tourTitle} />}

      <Pair
        items={[
          { label: ui.dateLabel, value: data.dateFormatted, sub: data.weekday },
          {
            label: ui.departureTimeLabel,
            value: data.time ?? '—',
            sub: onBoard && data.boardingStartTime ? ui.boardingFrom(data.boardingStartTime) : null,
          },
        ]}
      />

      {/* Biniş kartı */}
      <div className={styles.ticket}>
        <div className={styles.ticketMain}>
          <p className={styles.small}>{ui.reservationCode}</p>
          <p className={styles.code}>{data.reference}</p>
          {ticketLines
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className={styles.ticketLine}>
                <p className={styles.small}>{label}</p>
                <p className={styles.strong}>{value}</p>
              </div>
            ))}
        </div>
        {data.qrUrl && !cancelled ? (
          <button type="button" onClick={() => setPassOpen(true)} className={styles.stub}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={data.qrUrl} alt="QR" width={172} height={172} />
            <span className={styles.stubHint}>{ui.scanHint}</span>
            <span className={styles.stubLink}>{ui.expandBoardingPass}</span>
          </button>
        ) : null}
      </div>

      {!cancelled && (data.ticketPath || data.pdfPath) ? (
        <div className={styles.buttons}>
          {data.ticketPath && !ticketPage ? (
            <a href={data.ticketPath} target="_blank" rel="noopener noreferrer" className={styles.button}>
              {ui.viewTicket}
            </a>
          ) : null}
          {data.pdfPath ? (
            <a href={data.pdfPath} className={ticketPage ? styles.button : styles.buttonOutline}>
              {ui.downloadPdf}
            </a>
          ) : null}
        </div>
      ) : null}

      {/* Ödeme */}
      {cancelled ? null : (
        <section className={styles.section}>
          <Heading locale={locale}>{ui.paymentTitle}</Heading>
          <Rows
            rows={[
              {
                label: ui.statusLabel,
                value: depositOnly
                  ? ui.depositPaidBadge
                  : data.isPaid
                    ? ui.paidBadge
                    : data.isPendingCash
                      ? ui.cashDueBadge
                      : ui.pendingBadge,
              },
              depositOnly && { label: ui.totalLabel, value: money(data.totalPrice) },
              depositOnly && { label: ui.paidDepositLabel, value: money(data.totalPrice - data.remainingAtDoor) },
              depositOnly
                ? { label: data.isYachtDeposit ? ui.yachtRemainingLabel : ui.remainingCashLabel, value: money(data.remainingAtDoor), big: true }
                : { label: ui.totalLabel, value: money(data.totalPrice), big: true },
            ]}
          />
          {depositOnly ? <p className={styles.note}>{data.isYachtDeposit ? ui.yachtRemainingNote : ui.remainingCashNote}</p> : null}
        </section>
      )}

      {/* Buluşma noktası */}
      {onBoard ? (
        <section className={styles.section}>
          <Heading locale={locale}>{ui.whereTitle}</Heading>
          <p className={styles.place}>{data.meetingPoint}</p>
          <div className={styles.times}>
            {[
              [ui.boardingStartLabel, data.boardingStartTime],
              [ui.latestBoardingLabel, data.latestBoardingTime],
              [ui.departureTimeLabel, data.time],
            ].map(([label, value]) => (
              <div key={label}>
                <p className={styles.small}>{label}</p>
                <p className={styles.timeValue}>{value ?? '—'}</p>
              </div>
            ))}
          </div>
          {data.map ? (
            <div className={styles.map}>
              <TourMeetingMap map={data.map} label={ui.whereTitle} mapHref={data.mapLink ?? null} locale={locale} />
            </div>
          ) : data.mapLink ? (
            <div className={styles.buttons}>
              <a href={data.mapLink} target="_blank" rel="noopener noreferrer" className={styles.buttonOutline}>
                {ui.viewOnMap}
              </a>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Tura gelmeden önce */}
      {onBoard ? (
        <section className={styles.section}>
          <Heading locale={locale}>{ui.beforeTitle}</Heading>
          <ul className={styles.features}>
            <Feature icon={Backpack} title={ui.whatToBringTitle}>
              {ui.whatToBringText}
            </Feature>
            <Feature icon={UtensilsCrossed} title={ui.foodDrinkTitle}>
              {ui.foodDrinkPolicyText}
            </Feature>
            <Feature icon={LifeBuoy} title={ui.equipmentTitle}>
              {ui.equipmentProvidedText}
            </Feature>
            <Feature icon={Wine} title={ui.boatBarTitle}>
              <p>{ui.boatBarDesc}</p>
              <button type="button" onClick={() => setBarOpen(true)} className={styles.link}>
                {ui.boatBarCta}
              </button>
            </Feature>
          </ul>
        </section>
      ) : null}

      {/* Misafirler */}
      {!cancelled && data.guests.length > 0 ? (
        <section className={styles.section}>
          <Heading locale={locale}>{ui.guestListTitle}</Heading>
          <ul className={styles.rows}>
            {data.guests.map((g, i) => (
              <li key={i} className={styles.row}>
                <span className={styles.strong}>{g.name}</span>
                {g.mealLabel ? <span className={styles.small}>{g.mealLabel}</span> : null}
              </li>
            ))}
          </ul>
          {data.mealCounts.length > 0 ? (
            <p className={styles.note}>
              {ui.mealLabel}: {data.mealCounts.map((m) => `${m.label} × ${m.count}`).join(', ')}
            </p>
          ) : null}
          {notice?.at === 'guests' ? (
            <p className={styles.success} role="status">
              {notice.text}
            </p>
          ) : null}
          {panel === 'guests' ? (
            <div style={{ marginTop: 20 }}>
              <EditGuestInfoInline
                bookingId={data.bookingId}
                email={data.customerEmail}
                primaryFirstName={data.guests[0]?.firstName ?? ''}
                primaryLastName={data.guests[0]?.lastName ?? ''}
                additionalTravelers={Array.from({ length: additionalTravelerSlotCount(data.counts) }, (_, i) => ({
                  firstName: data.guests[i + 1]?.firstName ?? '',
                  lastName: data.guests[i + 1]?.lastName ?? '',
                }))}
                onCancel={() => setPanel(null)}
                onSuccess={() => {
                  setPanel(null)
                  setNotice({ at: 'guests', text: 'Misafir bilgileri güncellendi.' })
                  router.refresh()
                }}
              />
            </div>
          ) : (
            <p style={{ marginTop: 16 }}>
              <button type="button" onClick={() => toggle('guests')} className={styles.link}>
                {ui.editInfoLink}
              </button>
            </p>
          )}
        </section>
      ) : null}

      {/* Takvim, tarih değiştirme, iade */}
      {cancelled ? null : (
        <section className={styles.section}>
          <Heading locale={locale}>{ui.manageTitle}</Heading>
          {notice?.at === 'manage' ? (
            <p className={styles.success} role="status">
              {notice.text}
            </p>
          ) : null}
          <div style={{ marginTop: 6 }}>
            <div className={styles.actionItem}>
              <button type="button" onClick={() => toggle('calendar')} aria-expanded={panel === 'calendar'} className={styles.action}>
                <CalendarPlus strokeWidth={1.75} aria-hidden />
                <span className={styles.actionText}>
                  <strong>{ui.addToCalendar}</strong>
                  {ui.calendarDesc}
                </span>
                <ChevronRight className={styles.chevron} aria-hidden />
              </button>
              {panel === 'calendar' ? (
                <div className={styles.menu}>
                  {data.icsUrl ? (
                    <a href={data.icsUrl}>
                      <CalendarDays strokeWidth={1.75} aria-hidden />
                      {ui.appleOutlookCalendar}
                    </a>
                  ) : null}
                  {data.googleCalendarUrl ? (
                    <a href={data.googleCalendarUrl} target="_blank" rel="noopener noreferrer">
                      <GoogleLogo />
                      {ui.googleCalendar}
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className={styles.actionItem}>
              <button type="button" onClick={() => toggle('date')} aria-expanded={panel === 'date'} className={styles.action}>
                <CalendarClock strokeWidth={1.75} aria-hidden />
                <span className={styles.actionText}>
                  <strong>{ui.changeDate}</strong>
                  {ui.changeDateDesc}
                </span>
                <ChevronRight className={styles.chevron} aria-hidden />
              </button>
              {panel === 'date' ? (
                <ChangeDateInline
                  bookingId={data.bookingId}
                  email={data.customerEmail}
                  tourId={data.tourId}
                  classId={data.classId}
                  className={data.className}
                  currentDate={data.dateRaw}
                  currentFirstClassLocas={data.firstClassLocas}
                  totalPax={data.totalPax}
                  refundStatus={refundStatus}
                  locale={locale}
                  onCancel={() => setPanel(null)}
                  onSuccess={() => {
                    setPanel(null)
                    setNotice({ at: 'manage', text: 'Rezervasyon tarihiniz güncellendi.' })
                    router.refresh()
                  }}
                />
              ) : null}
            </div>

            <div className={styles.actionItem}>
              {canRequestRefund ? (
                <button type="button" onClick={() => setRefundOpen(true)} className={styles.action}>
                  <Undo2 strokeWidth={1.75} aria-hidden />
                  <span className={styles.actionText}>
                    <strong>{ui.requestRefund}</strong>
                    {refundText}
                  </span>
                  <ChevronRight className={styles.chevron} aria-hidden />
                </button>
              ) : (
                <div className={`${styles.action} ${refundRequested ? styles.actionWaiting : ''}`} role={refundRequested ? 'status' : undefined}>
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
      )}

      <section className={styles.section}>
        <Heading locale={locale}>{ui.needHelpTitle}</Heading>
        <p style={{ marginTop: 10 }}>{ui.helpText}</p>
        <HelpContacts contact={{ phone: data.supportPhone, email: data.supportEmail, whatsappHref: data.whatsappHref }} />
      </section>

      <p className={styles.home}>
        <Link href={data.homeUrl} className={styles.link}>
          {ui.backHome}
        </Link>
      </p>

      {barOpen ? <BarMenuModal locale={locale} onClose={() => setBarOpen(false)} closeAria={ui.close} /> : null}
      {passOpen ? <BoardingPassModal data={data} ui={ui} showTicketLink={!ticketPage} onClose={() => setPassOpen(false)} /> : null}
      {refundOpen ? (
        <RefundDialog
          bookingId={data.bookingId}
          email={data.customerEmail}
          ui={ui}
          onClose={() => setRefundOpen(false)}
          onSent={(message) => {
            setRefundStatus('requested')
            setRefundMessage(message)
            setRefundOpen(false)
          }}
        />
      ) : null}
    </div>
  )
}
