/**
 * GET  /api/admin/qr-menu/locations — tüm konumlar (QR adresleriyle).
 * POST /api/admin/qr-menu/locations — tek konum { section, deck?, kind, label, sortOrder? }
 *      ya da toplu { bulk: { section, deck?, kind, prefix, start, count, pad? } } → "Yatak 01…Yatak 20".
 * Her konuma kalıcı, tahmin edilemez bir kod verilir; ad değişse de QR değişmez.
 */
import { NextResponse } from 'next/server'
import { qrAdminActor } from '@/lib/qrMenu/adminAuth'
import { createLocations, listLocations, type LocationInput } from '@/lib/qrMenu/db'
import { isQrLocationKind } from '@/lib/qrMenu/config'
import { cleanText } from '@/lib/qrMenu/orders'
import { locationUrl } from '@/lib/qrMenu/qrImage'
import { NO_STORE, qrErrorResponse, readJson } from '@/lib/qrMenu/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  if (!(await qrAdminActor(request))) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  try {
    const locations = await listLocations()
    return NextResponse.json({ locations: locations.map((l) => ({ ...l, url: locationUrl(l.code) })) }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/locations')
  }
}

export async function POST(request: Request) {
  const actor = await qrAdminActor(request)
  if (!actor) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  try {
    let inputs: LocationInput[] = []
    if (body.bulk && typeof body.bulk === 'object') {
      const b = body.bulk as Record<string, unknown>
      const section = cleanText(b.section, 60)
      const prefix = cleanText(b.prefix, 40)
      const deck = cleanText(b.deck, 40)
      const start = Number(b.start)
      const count = Number(b.count)
      const pad = Math.min(4, Math.max(1, Number(b.pad) || 2))
      if (!section || !prefix) return NextResponse.json({ error: 'Bölüm ve ad öneki gerekli.' }, { status: 400 })
      if (!isQrLocationKind(b.kind)) return NextResponse.json({ error: 'Konum türü seçin.' }, { status: 400 })
      if (!Number.isInteger(start) || start < 0 || start > 9999) return NextResponse.json({ error: 'Başlangıç numarası geçersiz.' }, { status: 400 })
      if (!Number.isInteger(count) || count < 1 || count > 200) return NextResponse.json({ error: 'Adet 1–200 arasında olmalı.' }, { status: 400 })
      inputs = Array.from({ length: count }, (_, i) => ({
        section,
        deck,
        kind: b.kind as LocationInput['kind'],
        label: `${prefix} ${String(start + i).padStart(pad, '0')}`,
        sortOrder: start + i,
      }))
    } else {
      const section = cleanText(body.section, 60)
      const label = cleanText(body.label, 60)
      if (!section || !label) return NextResponse.json({ error: 'Bölüm ve konum adı gerekli.' }, { status: 400 })
      if (!isQrLocationKind(body.kind)) return NextResponse.json({ error: 'Konum türü seçin.' }, { status: 400 })
      inputs = [{ section, label, deck: cleanText(body.deck, 40), kind: body.kind, sortOrder: Number.isInteger(Number(body.sortOrder)) ? Number(body.sortOrder) : 0 }]
    }
    const created = await createLocations(inputs)
    console.info('[admin/qr-menu/locations] eklendi', { count: created.length, by: actor.name })
    return NextResponse.json({ locations: created.map((l) => ({ ...l, url: locationUrl(l.code) })) }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/locations/post')
  }
}
