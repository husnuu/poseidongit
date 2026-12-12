/**
 * GET /api/admin/qr-menu/qr-zip?ids=a,b,c&format=png|svg|both — seçili konumların QR kodları tek ZIP.
 * ids verilmezse tüm aktif konumlar. Dosya adları konum adından: first-class-yatak-01.png
 * (PNG 1200 px ≈ 10 cm @ 300 dpi; SVG vektörel, matbaa için).
 */
import { NextResponse } from 'next/server'
import { qrAdminActor } from '@/lib/qrMenu/adminAuth'
import { listLocations } from '@/lib/qrMenu/db'
import { locationFileName, locationUrl, qrPng, qrSvg } from '@/lib/qrMenu/qrImage'
import { qrErrorResponse } from '@/lib/qrMenu/http'
import { createZip, type ZipEntry } from '@/lib/zip'
import { locationDisplayName } from '@/lib/qrMenu/config'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

export async function GET(request: Request) {
  if (!(await qrAdminActor(request))) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const sp = new URL(request.url).searchParams
  const format = sp.get('format') === 'svg' ? 'svg' : sp.get('format') === 'both' ? 'both' : 'png'
  const ids = new Set((sp.get('ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean))
  try {
    const all = await listLocations()
    const chosen = ids.size ? all.filter((l) => ids.has(l.id)) : all.filter((l) => l.isActive)
    if (chosen.length === 0) return NextResponse.json({ error: 'Konum seçilmedi.' }, { status: 400 })
    const used = new Map<string, number>()
    const entries: ZipEntry[] = []
    const index: string[] = ['Konum;Bölüm;Kat;Adres']
    for (const loc of chosen) {
      let base = locationFileName(loc)
      const n = (used.get(base) ?? 0) + 1
      used.set(base, n)
      if (n > 1) base = `${base}-${n}`
      const url = locationUrl(loc.code)
      if (format !== 'svg') entries.push({ name: `${format === 'both' ? 'png/' : ''}${base}.png`, data: await qrPng(url) })
      if (format !== 'png') entries.push({ name: `${format === 'both' ? 'svg/' : ''}${base}.svg`, data: await qrSvg(url) })
      index.push([locationDisplayName(loc), loc.section, loc.deck ?? '', url].map((v) => `"${v.replace(/"/g, '""')}"`).join(';'))
    }
    entries.push({ name: 'konumlar.csv', data: `﻿${index.join('\r\n')}` })
    const zip = createZip(entries)
    const stamp = new Date().toISOString().slice(0, 10)
    return new NextResponse(new Uint8Array(zip), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="poseidon-qr-kodlar-${stamp}.zip"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/qr-zip')
  }
}
