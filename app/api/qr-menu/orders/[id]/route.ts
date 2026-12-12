/**
 * GET /api/qr-menu/orders/:id?k=<takip anahtarı> — müşterinin sipariş takip verisi.
 * Anahtar olmadan hiçbir sipariş okunamaz; yanıtta başka müşteriye ait bilgi ve ödeme
 * ayrıntısı (kart, banka numaraları) yoktur.
 */
import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { authorizeCustomerOrder } from '@/lib/qrMenu/orders'
import { getOrder, toCustomerOrder } from '@/lib/qrMenu/db'
import { NO_STORE, qrErrorResponse } from '@/lib/qrMenu/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = await rateLimitResponse(request, 'qrRead')
  if (limited) return limited
  const { id } = await params
  const k = new URL(request.url).searchParams.get('k')
  try {
    await authorizeCustomerOrder(id, k)
    const order = await getOrder(id)
    if (!order) return NextResponse.json({ error: 'Sipariş bulunamadı.' }, { status: 404 })
    return NextResponse.json({ order: toCustomerOrder(order) }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'qr-menu/orders/get')
  }
}
