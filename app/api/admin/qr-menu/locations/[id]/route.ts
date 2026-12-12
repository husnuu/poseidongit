/** PATCH /api/admin/qr-menu/locations/:id — ad, bölüm, kat, tür, sıra, aktif / sipariş açık. Kod (QR) değişmez. */
import { NextResponse } from 'next/server'
import { qrAdminActor } from '@/lib/qrMenu/adminAuth'
import { updateLocation } from '@/lib/qrMenu/db'
import { isQrLocationKind } from '@/lib/qrMenu/config'
import { cleanText } from '@/lib/qrMenu/orders'
import { locationUrl } from '@/lib/qrMenu/qrImage'
import { NO_STORE, qrErrorResponse, readJson } from '@/lib/qrMenu/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await qrAdminActor(request))) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const { id } = await params
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  const patch: Parameters<typeof updateLocation>[1] = {}
  if (body.section !== undefined) {
    const v = cleanText(body.section, 60)
    if (!v) return NextResponse.json({ error: 'Bölüm boş olamaz.' }, { status: 400 })
    patch.section = v
  }
  if (body.label !== undefined) {
    const v = cleanText(body.label, 60)
    if (!v) return NextResponse.json({ error: 'Konum adı boş olamaz.' }, { status: 400 })
    patch.label = v
  }
  if (body.deck !== undefined) patch.deck = cleanText(body.deck, 40)
  if (body.kind !== undefined) {
    if (!isQrLocationKind(body.kind)) return NextResponse.json({ error: 'Geçersiz tür.' }, { status: 400 })
    patch.kind = body.kind
  }
  if (body.sortOrder !== undefined && Number.isInteger(Number(body.sortOrder))) patch.sortOrder = Number(body.sortOrder)
  if (typeof body.isActive === 'boolean') patch.isActive = body.isActive
  if (typeof body.orderingEnabled === 'boolean') patch.orderingEnabled = body.orderingEnabled
  try {
    const loc = await updateLocation(id, patch)
    if (!loc) return NextResponse.json({ error: 'Konum bulunamadı.' }, { status: 404 })
    return NextResponse.json({ location: { ...loc, url: locationUrl(loc.code) } }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/locations/patch')
  }
}
