import QRCode from 'qrcode'
import { getBaseUrl } from '@/lib/seo'
import { locationDisplayName } from './config'
import type { QrLocation } from './types'

/** Basılı QR'daki adres. Kısa tutulur (daha seyrek desen = uzaktan / kötü ışıkta daha kolay okunur). */
export function locationUrl(code: string): string {
  return `${getBaseUrl()}/q/${code}`
}

/** "First Class – Yatak 01" → "first-class-yatak-01" */
export function locationFileName(loc: Pick<QrLocation, 'section' | 'label'>): string {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', İ: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', Ö: 'o', Ş: 's', Ü: 'u' }
  return (
    locationDisplayName(loc)
      .replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => map[c] ?? c)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'konum'
  )
}

/** Baskı için yüksek çözünürlüklü PNG (varsayılan 1200 px ≈ 10 cm @ 300 dpi). */
export async function qrPng(url: string, size = 1200): Promise<Buffer> {
  const out = await QRCode.toBuffer(url, { type: 'png', width: size, margin: 2, errorCorrectionLevel: 'Q', color: { dark: '#000000', light: '#ffffff' } })
  return Buffer.isBuffer(out) ? out : Buffer.from(out)
}

/** Vektörel SVG (matbaa için, istenen boyuta kalite kaybı olmadan büyür). */
export async function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: 'svg', margin: 2, errorCorrectionLevel: 'Q', color: { dark: '#000000', light: '#ffffff' } })
}
