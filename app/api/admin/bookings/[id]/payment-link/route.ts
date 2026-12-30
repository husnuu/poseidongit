import { NextResponse } from 'next/server'
import { authorizeAdminOrAgent } from '@/lib/adminAuthServer'
import { preparePaymentLinkForBooking } from '@/lib/paymentLinks/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Ödeme bekleyen bir rezervasyonun ödeme linkini ve müşteriye gönderilecek hazır
 * mesajı döner (kopyalamak ya da WhatsApp ile göndermek için). E-posta göndermez;
 * e-posta için aynı klasördeki send-payment-link kullanılır.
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
  return NextResponse.json({ ok: true, share: prepared.share })
}
