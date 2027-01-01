import Link from 'next/link'
import { CircleAlert } from 'lucide-react'
import FailPageBackButton from '@/components/FailPageBackButton'
import { helpContactFor } from '@/lib/supportContact'
import { formatTicketDate } from '@/lib/voucher/formatTicketDate'
import { Badge, Heading, HelpContacts, Intro, Rows } from './TicketParts'
import styles from './Ticket.module.css'

export type FailedBooking = {
  id: string
  reference?: string | null
  tour_title?: string | null
  date?: string | null
  customer_first_name?: string | null
  customer_last_name?: string | null
}

/** Ödeme tamamlanamadı — /payment/fail ve /rezervasyon/basarisiz ortak ekranı. */
export default function PaymentFailedView({
  booking,
  fallbackRef,
  text,
  /** Karttan çekim yapılmadığı kesin olarak biliniyorsa gösterilir. */
  notCharged,
}: {
  booking: FailedBooking | null
  fallbackRef?: string
  text: string
  notCharged: boolean
}) {
  const ref = booking ? booking.reference?.trim() || booking.id.slice(0, 8).toUpperCase() : fallbackRef
  return (
    <div className={styles.page}>
      <Intro title="Ödeme tamamlanamadı" text={text}>
        <Badge icon={CircleAlert} tone="red" />
      </Intro>
      {notCharged ? (
        <p className={styles.notice}>
          <strong>Kartınızdan herhangi bir tutar çekilmedi.</strong> Kart bilgilerinizi kontrol ederek yeniden deneyebilirsiniz.
          Sorun sürerse farklı bir kart kullanın.
        </p>
      ) : null}
      {booking ? (
        <div style={{ marginTop: 20 }}>
          <Rows
            rows={[
              { label: 'Rezervasyon kodu', value: ref },
              { label: 'Misafir', value: [booking.customer_first_name, booking.customer_last_name].filter(Boolean).join(' ').trim() },
              { label: 'Tur', value: booking.tour_title ?? '' },
              { label: 'Tarih', value: booking.date ? formatTicketDate(String(booking.date)) : '' },
            ]}
          />
        </div>
      ) : null}
      <div className={styles.buttons}>
        <FailPageBackButton />
        <Link href="/" className={styles.buttonOutline}>
          Ana sayfaya dön
        </Link>
      </div>
      <section className={styles.section}>
        <Heading locale="tr">Sorunuz mu var?</Heading>
        <p style={{ marginTop: 10 }}>Bize telefon, WhatsApp veya e-posta ile ulaşabilirsiniz.</p>
        <HelpContacts contact={helpContactFor(`Merhaba, ödeme işlemim başarısız oldu.${ref ? ` Rezervasyon no: ${ref}` : ''}`)} />
      </section>
    </div>
  )
}
