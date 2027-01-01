/**
 * E-postalarda kullanılan logo ve ikonlar. Hepsi PNG: Gmail ve Outlook SVG göstermez.
 * Dosyalar public/images/email altında; ikonlar scripts/generate-email-icons.mjs ile üretilir.
 */

/** Görseller her zaman canlı siteden yüklenir (önizleme adresleri gelen kutusunda açılmaz). */
export const EMAIL_ASSET_BASE = 'https://cesmetekneturu.net/images/email'

const EMAIL_LOGO_PNG_URL = `${EMAIL_ASSET_BASE}/poseidon-logo.png`

export type EmailIconName =
  | 'calendar'
  | 'check'
  | 'clock'
  | 'users'
  | 'user'
  | 'boat'
  | 'class'
  | 'ticket'
  | 'wallet'
  | 'card'
  | 'lock'
  | 'shield'
  | 'phone'
  | 'mail'
  | 'pin'
  | 'bag'
  | 'food'
  | 'receipt'
  | 'x'
  | 'hash'
  | 'edit'
  | 'camera'
  | 'whatsapp'

/** Süs ikonu: metnin yanında durduğu için alt metni boştur. Sitedeki gibi koyu gri; onaylarda yeşil. */
export function emailIcon(name: EmailIconName, size = 20, tone: 'gray' | 'green' = 'gray'): string {
  const file = name === 'whatsapp' ? 'whatsapp-blue' : `${name}-${tone}`
  return `<img src="${EMAIL_ASSET_BASE}/icons/${file}.png" width="${size}" height="${size}" alt="" style="display:inline-block;width:${size}px;height:${size}px;border:0;outline:none;vertical-align:middle;" />`
}

/** E-postaların üst başlığındaki logo (beyaz zeminli PNG: koyu modda da okunur). */
export function emailLogo(siteName: string, width = 150): string {
  const alt = siteName.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  return `<img src="${EMAIL_LOGO_PNG_URL}" width="${width}" alt="${alt}" style="display:inline-block;width:${width}px;max-width:${width}px;height:auto;border:0;outline:none;text-decoration:none;font-size:18px;font-weight:700;color:#131719;" />`
}
