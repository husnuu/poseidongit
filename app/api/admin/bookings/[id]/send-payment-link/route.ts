import { NextResponse } from 'next/server'
import { authorizeAdminOrAgent } from '@/lib/adminAuthServer'
import { sendPaymentLinkEmail } from '@/lib/email'
import { preparePaymentLinkForBooking } from '@/lib/paymentLinks/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Ödemesi tamamlanmamış (pending) veya elle oluşturulmuş bir rezervasyona ödeme linkini
 * e-posta ile gönderir. Müşteri ödemeyi tamamladığında mevcut NestPay callback akışı
 * rezervasyonu otomatik onaylar.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorizeAdminOrAgent(request))) {
    return NextResponse.json({ error: 'Yetkisiz erişim' }, { status: 401 })
  }

  const { id: bookingId } = await params
  if (!bookingId?.trim()) {
    return NextResponse.json({ error: 'Geçersiz rezervasyon' }, { status: 400 })
  }

  const prepared = await preparePaymentLinkForBooking(bookingId.trim())
  if (!prepared.ok) return NextResponse.json({ error: prepared.error }, { status: prepared.status })
  const { row, accessToken, share } = prepared

  if (!share.email) {
    return NextResponse.json({ error: 'Müşteri e-posta adresi kayıtlı değil' }, { status: 400 })
  }

  const result = await sendPaymentLinkEmail({
    bookingId: bookingId.trim(),
    accessToken,
    tourTitle: String(row.tour_title ?? '—'),
    date: String(row.date ?? ''),
    time: typeof row.time === 'string' ? row.time : null,
    amountDue: share.amountDue,
    totalPrice: share.totalPrice,
    currency: String(row.currency ?? 'TRY') || 'TRY',
    className: row.class_name ?? null,
    firstClassLocas: Array.isArray(row.first_class_locas) ? row.first_class_locas : null,
    counts: {
      adult: Math.max(0, Number(row.adult_count ?? 0) || 0),
      child: Math.max(0, Number(row.child_count ?? 0) || 0),
      infant: Math.max(0, Number(row.infant_count ?? 0) || 0),
    },
    tourId: typeof row.tour_id === 'string' ? row.tour_id : null,
    customer: {
      firstName: row.customer_first_name ?? '',
      lastName: row.customer_last_name ?? '',
      email: share.email,
    },
    siteLocale: share.locale,
  })

  if (!result.ok) {
    return NextResponse.json({ error: result.error || 'Ödeme linki gönderilemedi', url: result.url }, { status: 502 })
  }
  return NextResponse.json({ ok: true, url: result.url })
}
