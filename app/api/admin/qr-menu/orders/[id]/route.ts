/**
 * GET  /api/admin/qr-menu/orders/:id — sipariş + durum geçmişi (kim, ne zaman) + ödeme denemeleri.
 * POST /api/admin/qr-menu/orders/:id
 *   { action: 'status', to: 'new'|'preparing'|'ready'|'delivered' }
 *   { action: 'cancel', reason }                         iptal; ödenmişse "İade bekliyor" olur
 *   { action: 'refund', method: 'bank'|'cash'|'other', note? }   iptal edilmiş siparişin iadesi
 *   { action: 'confirmPayment' } | { action: 'rejectPayment' }   doğrulanamayan ödeme
 */
import { NextResponse } from 'next/server'
import { qrAdminActor } from '@/lib/qrMenu/adminAuth'
import { getOrder, listOrderEvents, listPaymentAttemptsForOrder } from '@/lib/qrMenu/db'
import { cancelOrder, cleanText, setStatusManually } from '@/lib/qrMenu/orders'
import { confirmUnverifiedPayment, refundOrder, rejectUnverifiedPayment } from '@/lib/qrMenu/payment'
import { NO_STORE, qrErrorResponse, readJson } from '@/lib/qrMenu/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await qrAdminActor(request))) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const { id } = await params
  try {
    const order = await getOrder(id)
    if (!order) return NextResponse.json({ error: 'Sipariş bulunamadı.' }, { status: 404 })
    const [events, attempts] = await Promise.all([listOrderEvents(id), listPaymentAttemptsForOrder(id)])
    return NextResponse.json({ order, events, attempts }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/order')
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await qrAdminActor(request)
  if (!actor) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const { id } = await params
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  try {
    switch (body.action) {
      case 'status': {
        const to = body.to
        if (to !== 'new' && to !== 'preparing' && to !== 'ready' && to !== 'delivered') return NextResponse.json({ error: 'Geçersiz durum.' }, { status: 400 })
        return NextResponse.json({ order: await setStatusManually(id, to, actor) }, { headers: NO_STORE })
      }
      case 'cancel': {
        const reason = cleanText(body.reason, 200)
        if (!reason) return NextResponse.json({ error: 'İptal nedeni yazın.' }, { status: 400 })
        return NextResponse.json({ order: await cancelOrder(id, reason, actor) }, { headers: NO_STORE })
      }
      case 'refund': {
        const method = body.method
        if (method !== 'bank' && method !== 'cash' && method !== 'other') return NextResponse.json({ error: 'İade yöntemi seçin.' }, { status: 400 })
        const result = await refundOrder(id, method, cleanText(body.note, 200), actor)
        return NextResponse.json(result, { status: result.ok ? 200 : 502, headers: NO_STORE })
      }
      case 'confirmPayment':
        return NextResponse.json({ order: await confirmUnverifiedPayment(id, actor) }, { headers: NO_STORE })
      case 'rejectPayment':
        return NextResponse.json({ order: await rejectUnverifiedPayment(id, actor) }, { headers: NO_STORE })
      default:
        return NextResponse.json({ error: 'Geçersiz işlem.' }, { status: 400 })
    }
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/order/action')
  }
}
