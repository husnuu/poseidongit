import { SearchX } from 'lucide-react'
import { getBookingConfirmationData } from '@/lib/bookingConfirmation'
import BookingConfirmationView from '@/components/booking-confirmation/BookingConfirmationView'
import { StatusScreen } from '@/components/booking-confirmation/TicketParts'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const HOME = { label: 'Ana sayfaya dön', href: '/' }

function isSafeOid(value: string): boolean {
  return /^[0-9a-f-]{1,64}$/i.test(value)
}

export default async function PaymentSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ oid?: string }>
}) {
  const sp = await searchParams
  const oid = (sp.oid ?? '').trim()

  if (!oid || !isSafeOid(oid)) {
    return <StatusScreen icon={SearchX} title="Bağlantı geçersiz" text="Sipariş numarası eksik veya geçersiz." action={HOME} />
  }

  const data = await getBookingConfirmationData(oid)
  if (!data) {
    return <StatusScreen icon={SearchX} title="Rezervasyon bulunamadı" text="Kayıt yüklenemedi. Lütfen destek ile iletişime geçin." action={HOME} />
  }

  return <BookingConfirmationView data={data} />
}
