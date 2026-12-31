/**
 * E-postalarda kullanılan logo ve ikonlar. Hepsi PNG: Gmail ve Outlook SVG göstermez.
 * Dosyalar public/images/email altında; ikonlar scripts/generate-email-icons.mjs ile üretilir.
 */

/** Görseller her zaman canlı siteden yüklenir (önizleme adresleri gelen kutusunda açılmaz). */
const EMAIL_IMAGE_BASE = 'https://cesmetekneturu.net/images/email'

/** Beyaz zeminli logo; koyu modda da okunur. */
export const EMAIL_LOGO_PNG_URL = `${EMAIL_IMAGE_BASE}/poseidon-logo.png`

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

/** Süs ikonu: metnin yanında durduğu için alt metni boştur. */
export function emailIcon(name: EmailIconName, size = 18, tone: 'blue' | 'white' = 'blue'): string {
  const file = name === 'whatsapp' ? 'whatsapp-blue' : `${name}-${tone}`
  return `<img src="${EMAIL_IMAGE_BASE}/icons/${file}.png" width="${size}" height="${size}" alt="" style="display:inline-block;width:${size}px;height:${size}px;border:0;outline:none;vertical-align:middle;" />`
}

/** Başlıkların yanındaki açık mavi daire içinde ikon (tek hücreli tablo; Outlook kareye çevirir). */
export function emailIconBadge(name: EmailIconName, box = 44, size = 22): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="${box}" height="${box}" align="center" valign="middle" bgcolor="#eaf2fb" style="width:${box}px;height:${box}px;background:#eaf2fb;border-radius:${Math.round(box / 2)}px;text-align:center;vertical-align:middle;line-height:0;font-size:0;">${emailIcon(name, size)}</td></tr></table>`
}

/** Müşteri e-postalarının üst başlığındaki logo. */
export function emailLogo(siteName: string, width = 150): string {
  const alt = siteName.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  return `<img src="${EMAIL_LOGO_PNG_URL}" width="${width}" alt="${alt}" style="display:inline-block;width:${width}px;max-width:${width}px;height:auto;border:0;outline:none;text-decoration:none;font-size:18px;font-weight:700;color:#131719;" />`
}
