import { supabase } from '@/lib/supabase'
import PaymentFailedView, { type FailedBooking } from '@/components/booking-confirmation/PaymentFailedView'

export const dynamic = 'force-dynamic'
export const revalidate = 0

function isSafeBookingId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export default async function RezervasyonBasarisizPage({
  searchParams,
}: {
  searchParams: Promise<{ bookingId?: string }>
}) {
  const sp = await searchParams
  const bookingId = typeof sp.bookingId === 'string' ? sp.bookingId.trim() : ''

  const { data } = isSafeBookingId(bookingId)
    ? await supabase
        .from('bookings')
        .select('id, status, reference, tour_title, date, customer_first_name, customer_last_name')
        .eq('id', bookingId)
        .maybeSingle()
    : { data: null }

  if (!data) {
    return (
      <PaymentFailedView
        booking={null}
        text="Kartınızdan herhangi bir çekim yapılmamış olabilir. Tekrar denemek için geri dönün."
        notCharged={false}
      />
    )
  }

  const status = String(data.status ?? 'pending').toLowerCase()
  const isPaid = status === 'paid' || status === 'confirmed'
  return (
    <PaymentFailedView
      booking={data as FailedBooking}
      text={
        isPaid
          ? 'Kayıtlarımızda ödemeniz alınmış görünüyor. Tutarsızlık varsa lütfen bizimle iletişime geçin.'
          : 'Ödeme işleminiz başarısız sonuçlandı.'
      }
      notCharged={!isPaid}
    />
  )
}
