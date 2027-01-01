import { NextRequest, NextResponse } from 'next/server'
import { wikimediaStaticMapUrl } from '@/lib/staticMap'
import { HEAD_PATH } from '@/components/icons/PoseidonHead'

export const dynamic = 'force-dynamic'

/** Tur sayfasındaki harita işaretinin aynısı (60×76), iki kat boyda; ucu haritanın ortasına gelir. */
const PIN = { width: 104, height: 132 }
const PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 76" width="${PIN.width}" height="${PIN.height}"><path d="M30 74.5C27 74.5 3 49 3 30a27 27 0 0 1 54 0c0 19-24 44.5-27 44.5Z" fill="#2168b8" stroke="#fff" stroke-width="3"/><path d="${HEAD_PATH}" fill="#fff" transform="translate(${30 - (377 * 40) / 1100} ${30 + (640 * 40) / 1100}) scale(${40 / 1100} ${-40 / 1100})"/></svg>`

async function withPin(png: ArrayBuffer): Promise<ArrayBuffer | Uint8Array<ArrayBuffer>> {
  try {
    const { default: sharp } = await import('sharp')
    const image = sharp(Buffer.from(png))
    const { width = 0, height = 0 } = await image.metadata()
    const out = await image
      .composite([
        {
          input: Buffer.from(PIN_SVG),
          left: Math.round(width / 2 - PIN.width / 2),
          top: Math.max(0, Math.round(height / 2 - PIN.height)),
        },
      ])
      .png()
      .toBuffer()
    return new Uint8Array(out)
  } catch (err) {
    console.error('[static-map] işaret eklenemedi:', err)
    return png
  }
}

/**
 * Toplanma noktası statik harita görseli proxy'si.
 * E-posta istemcileri (Gmail/Outlook) <img> için Wikimedia'yı doğrudan
 * hotlink edemez (User-Agent politikası); bu route sunucu tarafında
 * uygun User-Agent ile isteği yapıp PNG'yi döner.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const { searchParams } = new URL(request.url)
  const lat = Number(searchParams.get('lat'))
  const lng = Number(searchParams.get('lng'))
  const w = Math.min(Math.max(Number(searchParams.get('w')) || 600, 100), 1200)
  const h = Math.min(Math.max(Number(searchParams.get('h')) || 260, 100), 600)
  const pin = searchParams.get('pin') === '1'
  const z = Math.min(Math.max(Number(searchParams.get('z')) || 15, 3), 18)

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: 'Geçersiz koordinat' }, { status: 400 })
  }

  const upstreamUrl = wikimediaStaticMapUrl(lat, lng, { width: w, height: h, zoom: z, retina: pin })

  try {
    const ctrl = new AbortController()
    const kill = setTimeout(() => ctrl.abort(), 8000)
    const res = await fetch(upstreamUrl, {
      signal: ctrl.signal,
      headers: {
        'User-Agent':
          `${process.env.NEXT_PUBLIC_SITE_NAME?.trim() || 'PoseidonBooking'}/1.0 (${process.env.SUPPORT_EMAIL?.trim() || 'turkeycesme@hotmail.com'})`,
      },
    }).finally(() => clearTimeout(kill))
    if (!res.ok) {
      return NextResponse.json({ error: 'Harita alınamadı' }, { status: 502 })
    }
    const raw = await res.arrayBuffer()
    const bytes = pin ? await withPin(raw) : raw
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Harita alınamadı' }, { status: 502 })
  }
}
