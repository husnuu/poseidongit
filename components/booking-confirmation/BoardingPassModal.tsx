'use client'

import Link from 'next/link'
import type { BookingConfirmationData } from '@/lib/bookingConfirmation'
import type { BookingConfirmationUi } from './bookingConfirmationUi'
import TicketDialog from './TicketDialog'
import styles from './Ticket.module.css'

/** Büyütülmüş biniş kartı: QR üstte, kesik çizginin altında bilgiler. */
export default function BoardingPassModal({
  data,
  ui,
  showTicketLink,
  onClose,
}: {
  data: BookingConfirmationData
  ui: BookingConfirmationUi
  showTicketLink: boolean
  onClose: () => void
}) {
  const cells: [string, string, boolean?][] = [
    [ui.tourLabel, data.tourTitle, true],
    [ui.reservationOwner, data.guests[0]?.name ?? '—'],
    [ui.guestsCount, data.guestsLine],
    [ui.dateLabel, data.dateFormatted],
    [ui.departureTimeLabel, data.time ?? '—'],
  ]
  return (
    <TicketDialog title={ui.boardingPassTitle} closeLabel={ui.close} onClose={onClose}>
      <div className={styles.pass}>
        <div className={styles.passQr}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {data.qrUrl ? <img src={data.qrUrl} alt="QR" width={212} height={212} /> : null}
          <p className={styles.code}>{data.reference}</p>
          <p className={styles.small}>{ui.boardingPassHint}</p>
        </div>
        <div className={styles.passInfo}>
          {cells.map(([label, value, wide]) => (
            <div key={label} className={wide ? styles.wide : undefined}>
              <p className={styles.small}>{label}</p>
              <p className={styles.strong}>{value}</p>
            </div>
          ))}
        </div>
      </div>
      {showTicketLink && data.ticketPath ? (
        <div className={styles.buttons}>
          <Link href={data.ticketPath} target="_blank" rel="noopener noreferrer" className={styles.button}>
            {ui.viewFullTicket}
          </Link>
        </div>
      ) : null}
    </TicketDialog>
  )
}
