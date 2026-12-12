/**
 * GET   /api/admin/qr-menu/settings — sipariş alımı (genel), kapalı mesajı, kategori → istasyon.
 * PATCH /api/admin/qr-menu/settings { orderingEnabled?, closedMessage?, stationMap? }
 * Sipariş alımı kapalıyken müşteriler menüyü görür ama sipariş veremez (ör. tekne limana döndü).
 */
import { NextResponse } from 'next/server'
import { qrAdminActor } from '@/lib/qrMenu/adminAuth'
import { getSettings, updateSettings } from '@/lib/qrMenu/db'
import { QR_CATEGORY_LABELS, stationForCategory, type QrStation } from '@/lib/qrMenu/config'
import { getQrMenuItemsTr } from '@/lib/qrMenu/menu'
import { cleanText } from '@/lib/qrMenu/orders'
import { NO_STORE, qrErrorResponse, readJson } from '@/lib/qrMenu/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

async function payload() {
  const [settings, items] = await Promise.all([getSettings(), getQrMenuItemsTr()])
  const keys = Array.from(new Set([...Object.keys(QR_CATEGORY_LABELS), ...items.map((i) => i.category)]))
  return {
    settings,
    categories: keys.map((key) => ({
      key,
      label: QR_CATEGORY_LABELS[key] ?? key,
      station: stationForCategory(key, settings.stationMap),
      itemCount: items.filter((i) => i.category === key).length,
    })),
  }
}

export async function GET(request: Request) {
  if (!(await qrAdminActor(request))) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  try {
    return NextResponse.json(await payload(), { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/settings')
  }
}

export async function PATCH(request: Request) {
  const actor = await qrAdminActor(request)
  if (!actor) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  const patch: Parameters<typeof updateSettings>[0] = {}
  if (typeof body.orderingEnabled === 'boolean') patch.orderingEnabled = body.orderingEnabled
  if (body.closedMessage !== undefined) patch.closedMessage = cleanText(body.closedMessage, 200)
  if (body.stationMap && typeof body.stationMap === 'object' && !Array.isArray(body.stationMap)) {
    const map: Record<string, QrStation> = {}
    for (const [k, v] of Object.entries(body.stationMap as Record<string, unknown>)) {
      if (/^[a-z0-9_]{1,40}$/.test(k) && (v === 'bar' || v === 'kitchen')) map[k] = v
    }
    patch.stationMap = map
  }
  try {
    await updateSettings(patch, actor.name ?? 'Yönetici')
    console.info('[admin/qr-menu/settings] güncellendi', { by: actor.name, patch })
    return NextResponse.json(await payload(), { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/settings/patch')
  }
}
