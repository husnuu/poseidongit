import { HEAD_PATH } from '@/components/icons/PoseidonHead'
import { wikimediaStaticMapUrl } from '@/lib/staticMap'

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

/** Buluşma noktasının sabit harita görseli (PNG); `pin` ile iki kat çözünürlük ve Poseidon işareti. Alınamazsa null. */
export async function fetchStaticMapPng(o: {
  lat: number
  lng: number
  width: number
  height: number
  zoom: number
  pin: boolean
}): Promise<ArrayBuffer | Uint8Array<ArrayBuffer> | null> {
  const url = wikimediaStaticMapUrl(o.lat, o.lng, { width: o.width, height: o.height, zoom: o.zoom, retina: o.pin })
  try {
    const ctrl = new AbortController()
    const kill = setTimeout(() => ctrl.abort(), 8000)
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': `${process.env.NEXT_PUBLIC_SITE_NAME?.trim() || 'PoseidonBooking'}/1.0 (${process.env.SUPPORT_EMAIL?.trim() || 'turkeycesme@hotmail.com'})`,
      },
    }).finally(() => clearTimeout(kill))
    if (!res.ok) return null
    const raw = await res.arrayBuffer()
    return o.pin ? await withPin(raw) : raw
  } catch {
    return null
  }
}
