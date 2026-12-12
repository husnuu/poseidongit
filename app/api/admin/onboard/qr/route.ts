/**
 * GET /api/admin/onboard/qr?format=png|svg — genel Poseidon Onboard QR kodu (konumsuz: tur programı,
 * koylar, tekne rehberi). Masa / loca / yatak kodları QR menü › Konumlar sayfasından alınır.
 */
import { NextResponse } from 'next/server'
import { getBaseUrl } from '@/lib/seo'
import { qrPng, qrSvg } from '@/lib/qrMenu/qrImage'
import { requireAdmin } from '@/lib/onboard/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const sp = new URL(request.url).searchParams
  const format = sp.get('format') === 'svg' ? 'svg' : 'png'
  const disposition = `${sp.get('inline') === '1' ? 'inline' : 'attachment'}; filename="poseidon-onboard-genel.${format}"`
  const url = `${getBaseUrl()}/onboard`
  if (format === 'svg') {
    return new NextResponse(await qrSvg(url), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Content-Disposition': disposition, 'Cache-Control': 'private, max-age=300' } })
  }
  return new NextResponse(new Uint8Array(await qrPng(url, 1200)), { headers: { 'Content-Type': 'image/png', 'Content-Disposition': disposition, 'Cache-Control': 'private, max-age=300' } })
}
