/**
 * GET  /api/qr-menu/ops/stock — ürünler ve satış durumu (bar / mutfak kendi istasyonununkileri görür).
 * POST /api/qr-menu/ops/stock { itemId, soldOut } — ürünü anında satışa kapat / aç.
 * Kapatılan ürün tüm QR menülerde "Tükendi" görünür ve sepete eklenemez. Fiyat, görsel,
 * açıklama Sanity Studio'dan yönetilir (yalnızca yetkili yöneticiler).
 */
import { NextResponse } from 'next/server'
import { getQrOpsFromRequest } from '@/lib/qrMenu/opsSession'
import { getSettings, getSoldOutIds, setSoldOut } from '@/lib/qrMenu/db'
import { getQrMenuItemsTr } from '@/lib/qrMenu/menu'
import { stationForCategory, stationsForRole } from '@/lib/qrMenu/config'
import { NO_STORE, qrErrorResponse, readJson } from '@/lib/qrMenu/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

async function stockList(allowedStations: string[]) {
  const [items, soldOut, settings] = await Promise.all([getQrMenuItemsTr(), getSoldOutIds(), getSettings()])
  return items
    .map((i) => ({
      id: i._id,
      title: i.title,
      category: i.category,
      price: i.price,
      station: stationForCategory(i.category, settings.stationMap),
      studioInStock: i.inStock,
      soldOut: soldOut.has(i._id),
    }))
    .filter((i) => allowedStations.includes(i.station))
}

export async function GET(request: Request) {
  const me = await getQrOpsFromRequest(request)
  if (!me) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 })
  const allowed = stationsForRole(me.role)
  if (allowed.length === 0) return NextResponse.json({ error: 'Stok ekranı bar ve mutfak ekibine açık.' }, { status: 403 })
  try {
    return NextResponse.json({ items: await stockList(allowed) }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'qr-ops/stock')
  }
}

export async function POST(request: Request) {
  const me = await getQrOpsFromRequest(request)
  if (!me) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 })
  const allowed = stationsForRole(me.role)
  const body = await readJson(request)
  if (!body || typeof body.itemId !== 'string' || typeof body.soldOut !== 'boolean') {
    return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  }
  try {
    const list = await stockList(allowed)
    const item = list.find((i) => i.id === body.itemId)
    if (!item) return NextResponse.json({ error: 'Bu ürün için yetkiniz yok.' }, { status: 403 })
    await setSoldOut(item.id, body.soldOut as boolean, `${me.name} (${me.role})`)
    console.info('[qr-ops/stock]', { itemId: item.id, soldOut: body.soldOut, by: me.email })
    return NextResponse.json({ ok: true, item: { ...item, soldOut: body.soldOut } }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'qr-ops/stock/post')
  }
}
