/**
 * E-posta ikonlarını üretir: public/images/email/icons/<ad>-<ton>.png
 *
 * Gmail ve Outlook, e-postadaki SVG'yi göstermez; bu yüzden ikonlar PNG'dir.
 * Yeni ikon için aşağıdaki listeye ekleyip çalıştırın: node scripts/generate-email-icons.mjs
 * (lib/emailIcons.ts içindeki EmailIconName ile aynı adlar.)
 */
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import * as lucide from 'lucide-react'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images', 'email', 'icons')
const PX = 72 // 24 px'e kadar gösterilir; 3x çözünürlük

/* gray: kullanılan ton (sitedeki bilgi ikonları). blue/white: daha önce gönderilmiş
   e-postalar bu dosyaları gösterdiği için üretilmeye devam eder. */
const TONES = {
  gray: { color: '#52565c', strokeWidth: 1.75 },
  blue: { color: '#2168b8', strokeWidth: 2 },
  white: { color: '#ffffff', strokeWidth: 2 },
}

const ICONS = {
  calendar: 'CalendarDays',
  check: 'Check',
  clock: 'Clock',
  users: 'Users',
  user: 'User',
  boat: 'Ship',
  class: 'Armchair',
  ticket: 'Ticket',
  wallet: 'Wallet',
  card: 'CreditCard',
  lock: 'Lock',
  shield: 'ShieldCheck',
  phone: 'Phone',
  mail: 'Mail',
  pin: 'MapPin',
  bag: 'Backpack',
  food: 'Utensils',
  receipt: 'ReceiptText',
  x: 'X',
  hash: 'Hash',
  edit: 'PencilLine',
  camera: 'Camera',
}

const WHATSAPP =
  'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.881 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z'

mkdirSync(OUT, { recursive: true })
const render = (svg, file) => sharp(Buffer.from(svg), { density: 300 }).resize(PX, PX).png({ compressionLevel: 9, palette: true }).toFile(path.join(OUT, file))

const jobs = []
for (const [name, component] of Object.entries(ICONS)) {
  const Icon = lucide[component]
  if (!Icon) throw new Error(`lucide ikonu yok: ${component}`)
  for (const [tone, style] of Object.entries(TONES)) {
    const svg = renderToStaticMarkup(createElement(Icon, { size: PX, ...style }))
    jobs.push(render(svg, `${name}-${tone}.png`))
  }
}
jobs.push(
  render(
    renderToStaticMarkup(createElement(lucide.Check, { size: PX, color: '#1a8f4a', strokeWidth: 2.25 })),
    'check-green.png'
  ),
  render(`<svg xmlns="http://www.w3.org/2000/svg" width="${PX}" height="${PX}" viewBox="0 0 24 24"><path fill="#1fa855" d="${WHATSAPP}"/></svg>`, 'whatsapp-blue.png')
)
await Promise.all(jobs)
console.log(`${jobs.length} ikon yazıldı → ${OUT}`)
