import { supabase } from '@/lib/supabase'
import { todayStrIstanbul } from '@/lib/istanbulTime'

export interface PaymentLinkSummary {
  bookingId: string
  status: string
  tourId: string
  tourTitle: string
  date: string
  time: string | null
  className: string
  counts: { adult: number; child: number; infant: number }
  currency: string
  totalPrice: number
  /** NestPay'in tahsil edeceği tutar — /api/payment/start ile birebir aynı hesap (kapora varsa kapora, yoksa tam tutar). */
  amountDue: number
  customerFirstName: string
  customerLastName: string
  accessToken: string | null
  /** Tur tarihi geçmiş (İstanbul saatiyle bugünden önce) — link artık ödeme almaz. */
  datePassed: boolean
}

/** Ödeme linki sayfası için minimal, sadece gerekli alanları çeken sorgu. */
export async function getPaymentLinkSummary(bookingId: string): Promise<PaymentLinkSummary | null> {
  const { data, error } = await supabase
    .from('bookings')
    .select(
      'id, status, tour_id, tour_title, date, time, class_name, adult_count, child_count, infant_count, currency, total_price, paid_now, customer_first_name, customer_last_name, access_token'
    )
    .eq('id', bookingId)
    .maybeSingle()
  if (error || !data) return null

  const totalPrice = Number(data.total_price ?? 0)
  const paidNowRaw = data.paid_now
  const paidNow =
    paidNowRaw != null && Number.isFinite(Number(paidNowRaw)) && Number(paidNowRaw) > 0
      ? Number(paidNowRaw)
      : null
  const amountDue = paidNow != null ? Math.min(totalPrice, paidNow) : totalPrice
  const date = String(data.date ?? '').slice(0, 10)
  const count = (v: unknown) => Math.max(0, Number(v ?? 0) || 0)

  return {
    bookingId: data.id,
    status: String(data.status ?? '').trim().toLowerCase(),
    tourId: String(data.tour_id ?? '').trim(),
    tourTitle: String(data.tour_title ?? '—'),
    date,
    time: typeof data.time === 'string' && data.time.trim() ? data.time.trim() : null,
    className: String(data.class_name ?? '').trim(),
    counts: { adult: count(data.adult_count), child: count(data.child_count), infant: count(data.infant_count) },
    currency: String(data.currency ?? 'TRY'),
    totalPrice,
    amountDue,
    customerFirstName: String(data.customer_first_name ?? '').trim(),
    customerLastName: String(data.customer_last_name ?? '').trim(),
    accessToken: typeof data.access_token === 'string' ? data.access_token : null,
    datePassed: !!date && date < todayStrIstanbul(),
  }
}
