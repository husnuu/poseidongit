/**
 * GET /api/qr-menu/ops/orders — bar / mutfak / servis ekranının canlı listesi.
 * Yalnızca ödemesi banka tarafından onaylanmış, aktif siparişler (+ son 30 dakikada
 * teslim edilenler, yanlış dokunuşu geri almak için) döner. Ekran birkaç saniyede bir sorar.
 */
import { NextResponse } from 'next/server'
import { getQrOpsFromRequest } from '@/lib/qrMenu/opsSession'
import { listOrders } from '@/lib/qrMenu/db'
import { NO_STORE, qrErrorResponse } from '@/lib/qrMenu/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const me = await getQrOpsFromRequest(request)
  if (!me) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 })
  try {
    const since = new Date(Date.now() - 30 * 60_000).toISOString()
    const [active, recent] = await Promise.all([
      listOrders({ statuses: ['new', 'preparing', 'ready'], paymentStatuses: ['paid'], order: 'paid_asc', limit: 300 }),
      listOrders({ statuses: ['delivered'], paymentStatuses: ['paid'], order: 'updated_desc', limit: 30 }),
    ])
    const recentDelivered = recent.filter((o) => (o.deliveredAt ?? '') >= since)
    return NextResponse.json({ orders: active, recentDelivered, serverTime: new Date().toISOString() }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'qr-ops/orders')
  }
}
