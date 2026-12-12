/**
 * POST /api/qr-menu/orders/:id/pay { k } — banka ödeme formunu üretir (3D Secure).
 * Tutar siparişin veritabanındaki toplamıdır. Her çağrı yeni bir ödeme denemesi (oid) açar;
 * sipariş zaten ödendiyse form yerine takip adresi döner.
 */
import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { startQrPayment } from '@/lib/qrMenu/payment'
import { NO_STORE, qrErrorResponse, readJson } from '@/lib/qrMenu/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = await rateLimitResponse(request, 'qrOrder')
  if (limited) return limited
  const { id } = await params
  const body = await readJson(request)
  try {
    const result = await startQrPayment(id, body?.k)
    if (result.kind === 'already_paid') return NextResponse.json({ alreadyPaid: true, trackPath: result.trackPath }, { headers: NO_STORE })
    return NextResponse.json({ action: result.action, fields: result.fields }, { headers: NO_STORE })
  } catch (e) {
    if (e instanceof Error && /NESTPAY_|NEXT_PUBLIC_SITE_URL/.test(e.message)) {
      console.error('[qr-menu/pay] ödeme yapılandırması eksik', e.message)
      return NextResponse.json({ error: 'Online ödeme şu anda kullanılamıyor.' }, { status: 503 })
    }
    return qrErrorResponse(e, 'qr-menu/pay')
  }
}
