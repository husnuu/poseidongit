/** GET /api/admin/qr-menu/locations/:id/qr?format=png|svg — tek konumun QR kodu (indirme). */
import { NextResponse } from 'next/server'
import { qrAdminActor } from '@/lib/qrMenu/adminAuth'
import { getLocationById } from '@/lib/qrMenu/db'
import { locationFileName, locationUrl, qrPng, qrSvg } from '@/lib/qrMenu/qrImage'
import { qrErrorResponse } from '@/lib/qrMenu/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await qrAdminActor(request))) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const { id } = await params
  const sp = new URL(request.url).searchParams
  const format = sp.get('format') === 'svg' ? 'svg' : 'png'
  const inline = sp.get('inline') === '1'
  try {
    const loc = await getLocationById(id)
    if (!loc) return NextResponse.json({ error: 'Konum bulunamadı.' }, { status: 404 })
    const name = `qr-${locationFileName(loc)}.${format}`
    const disposition = `${inline ? 'inline' : 'attachment'}; filename="${name}"`
    if (format === 'svg') {
      return new NextResponse(await qrSvg(locationUrl(loc.code)), {
        headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Content-Disposition': disposition, 'Cache-Control': 'private, max-age=300' },
      })
    }
    const size = Math.min(2400, Math.max(200, Number(sp.get('size')) || 1200))
    return new NextResponse(new Uint8Array(await qrPng(locationUrl(loc.code), size)), {
      headers: { 'Content-Type': 'image/png', 'Content-Disposition': disposition, 'Cache-Control': 'private, max-age=300' },
    })
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/qr')
  }
}
