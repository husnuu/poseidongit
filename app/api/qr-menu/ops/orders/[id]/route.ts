/**
 * POST /api/qr-menu/ops/orders/:id — tek dokunuşla durum güncelleme.
 * { action: 'start', station }            istasyon hazırlamaya başladı
 * { action: 'item', itemId, ready }       ürün hazır / geri al
 * { action: 'stationReady', station }     istasyonun tüm ürünleri hazır
 * { action: 'deliver' }                   teslim edildi (servis, yönetici)
 * { action: 'status', to }                yalnızca yönetici: durumu elle değiştir
 * Her işlem personelin adıyla ve saatiyle sipariş geçmişine yazılır.
 */
import { NextResponse } from 'next/server'
import { getQrOpsFromRequest, opsActor } from '@/lib/qrMenu/opsSession'
import { stationsForRole, type QrStation } from '@/lib/qrMenu/config'
import { markDelivered, markStationReady, setItemReady, setStatusManually, startStation } from '@/lib/qrMenu/orders'
import { NO_STORE, qrErrorResponse, readJson } from '@/lib/qrMenu/http'
import { rateLimitResponse } from '@/lib/rateLimit'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const isStation = (v: unknown): v is QrStation => v === 'bar' || v === 'kitchen'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = await rateLimitResponse(request, 'crewAction')
  if (limited) return limited
  const me = await getQrOpsFromRequest(request)
  if (!me) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 })
  const { id } = await params
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  const actor = opsActor(me)
  const allowed = stationsForRole(me.role)
  try {
    let order
    switch (body.action) {
      case 'start':
        if (!isStation(body.station)) return NextResponse.json({ error: 'İstasyon seçin.' }, { status: 400 })
        order = await startStation(id, body.station, allowed, actor)
        break
      case 'item':
        if (typeof body.itemId !== 'string') return NextResponse.json({ error: 'Ürün seçin.' }, { status: 400 })
        order = await setItemReady(id, body.itemId, body.ready !== false, allowed, actor)
        break
      case 'stationReady':
        if (!isStation(body.station)) return NextResponse.json({ error: 'İstasyon seçin.' }, { status: 400 })
        order = await markStationReady(id, body.station, allowed, actor)
        break
      case 'deliver':
        if (me.role !== 'service' && me.role !== 'manager') {
          return NextResponse.json({ error: 'Teslim işaretini servis ekibi verir.' }, { status: 403 })
        }
        order = await markDelivered(id, actor, { force: me.role === 'manager' })
        break
      case 'status': {
        if (me.role !== 'manager') return NextResponse.json({ error: 'Bu işlem yalnızca yöneticiye açık.' }, { status: 403 })
        const to = body.to
        if (to !== 'new' && to !== 'preparing' && to !== 'ready' && to !== 'delivered') {
          return NextResponse.json({ error: 'Geçersiz durum.' }, { status: 400 })
        }
        order = await setStatusManually(id, to, actor)
        break
      }
      default:
        return NextResponse.json({ error: 'Geçersiz işlem.' }, { status: 400 })
    }
    return NextResponse.json({ order }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'qr-ops/orders/action')
  }
}
