import { supabase } from '@/lib/supabase'
import PaymentFailedView, { type FailedBooking } from '@/components/booking-confirmation/PaymentFailedView'

export const dynamic = 'force-dynamic'
export const revalidate = 0

function isSafeOid(value: string): boolean {
  return /^[0-9a-f-]{1,64}$/i.test(value)
}

export default async function PaymentFailPage({
  searchParams,
}: {
  searchParams: Promise<{ oid?: string; reason?: string }>
}) {
  const sp = await searchParams
  const oid = (sp.oid ?? '').trim()
  const hashFail = sp.reason === 'hash'
  const safeOid = oid && isSafeOid(oid) ? oid : ''

  const row: FailedBooking | null = safeOid
    ? await supabase
        .from('bookings')
        .select('id, status, reference, tour_title, date, customer_first_name, customer_last_name, tour_id')
        .eq('id', safeOid)
        .maybeSingle()
        .then(({ data }) => data as FailedBooking | null)
    : null

  return (
    <PaymentFailedView
      booking={row}
      fallbackRef={safeOid}
      text={
        hashFail
          ? 'Ödeme doğrulama hatası oluştu. Güvenlik nedeniyle işlem onaylanmadı.'
          : 'Ödeme işleminiz başarısız sonuçlandı.'
      }
      notCharged={!hashFail}
    />
  )
}
