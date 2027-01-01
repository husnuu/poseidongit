import { SearchX } from 'lucide-react'
import { getBookingConfirmationData } from '@/lib/bookingConfirmation'
import BookingConfirmationView from '@/components/booking-confirmation/BookingConfirmationView'
import { StatusScreen } from '@/components/booking-confirmation/TicketParts'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const HOME = { label: 'Ana sayfaya dön', href: '/' }

function isSafeBookingId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export default async function RezervasyonOnaylandiPage({
  searchParams,
}: {
  searchParams: Promise<{ bookingId?: string }>
}) {
  const sp = await searchParams
  const bookingId = typeof sp.bookingId === 'string' ? sp.bookingId.trim() : ''

  if (!bookingId || !isSafeBookingId(bookingId)) {
    return <StatusScreen icon={SearchX} title="Geçersiz bağlantı" text="Rezervasyon numarası eksik veya geçersiz." action={HOME} />
  }

  const data = await getBookingConfirmationData(bookingId, 'tr')
  if (!data) {
    return <StatusScreen icon={SearchX} title="Rezervasyon bulunamadı" text="Kayıt yüklenemedi veya mevcut değil." action={HOME} />
  }

  return <BookingConfirmationView data={data} />
}
