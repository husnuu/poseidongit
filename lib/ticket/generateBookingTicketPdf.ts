import {
  LineCapStyle,
  PDFDocument,
  PDFString,
  StandardFonts,
  appendQuadraticCurve,
  clip,
  closePath,
  endPath,
  lineTo,
  moveTo,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setCharacterSpacing,
  type Color,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import QRCode from 'qrcode'
import type { BookingConfirmationData } from '@/lib/bookingConfirmation'
import { getBookingConfirmationUi, type BookingConfirmationUi } from '@/components/booking-confirmation/bookingConfirmationUi'

/**
 * PDF bilet — sitedeki bilet sayfasının (/bilet/[id], BookingConfirmationView) birebir karşılığı:
 * aynı veri (getBookingConfirmationData), aynı metinler, aynı font (Plus Jakarta Sans), aynı kart düzeni.
 * Butonlar (takvim, tarih değiştir, iade, bar menüsü) PDF'te anlamsız olduğu için yok.
 * Kartlar içeriğe göre büyür; sayfaya sığmayan kart bütün olarak sonraki sayfaya geçer.
 */

export type BookingTicketPdfOptions = {
  /** QR içeriği — sitedeki QR ile aynı (bilet erişim linki). */
  qrPayload: string
  logoUrl?: string | null
  /** Alt bilgi ve bağlantı için site adresi (https://…). */
  siteUrl?: string | null
}

// ── Ölçüler: A4, web sütunu (max-w-xl) ortada; 1 css px ≈ 0.78 pt ─────────────
const PAGE_W = 595.28
const PAGE_H = 841.89
const COL_W = 432
const COL_X = (PAGE_W - COL_W) / 2
const GAP = 12 // mt-4
const BOTTOM = 36 // alt bilgi için ayrılan alan
const R_CARD = 13 // rounded-2xl

// ── Renkler: sayfadaki Tailwind değerleri ────────────────────────────────────
const hex = (h: string): Color => {
  const n = parseInt(h.replace('#', ''), 16)
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}
const INK = hex('#131719')
const Z400 = hex('#a1a1aa')
const Z500 = hex('#71717a')
const Z600 = hex('#52525b')
const Z100 = hex('#f4f4f5')
const BORDER = hex('#f1f5f9')
const PRIMARY = hex('#2168b8')
const WHITE = rgb(1, 1, 1)
const PILL = {
  paid: { bg: hex('#ecfdf5'), fg: hex('#047857') },
  deposit: { bg: hex('#eff6ff'), fg: PRIMARY },
  cash: { bg: hex('#fffbeb'), fg: hex('#b45309') },
  pending: { bg: Z100, fg: Z600 },
}

// ── Fontlar: süreç başına bir kez indirilir ──────────────────────────────────
const JAKARTA = 'https://cdn.jsdelivr.net/gh/tokotype/PlusJakartaSans@2.7.1/fonts/ttf/PlusJakartaSans'
const DEJAVU = 'https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf'
const FONT_URLS = {
  regular: `${JAKARTA}-Regular.ttf`,
  medium: `${JAKARTA}-Medium.ttf`,
  semibold: `${JAKARTA}-SemiBold.ttf`,
  bold: `${JAKARTA}-Bold.ttf`,
  black: `${JAKARTA}-ExtraBold.ttf`,
  // Yedek: ₺ simgesi ve Kiril harfleri Plus Jakarta'da yok.
  fbRegular: `${DEJAVU}/DejaVuSans.ttf`,
  fbBold: `${DEJAVU}/DejaVuSans-Bold.ttf`,
  // Rezervasyon kodu (sayfada font-mono).
  mono: `${DEJAVU}/DejaVuSansMono-Bold.ttf`,
} as const
type FontKey = keyof typeof FONT_URLS
type Weight = 'regular' | 'medium' | 'semibold' | 'bold' | 'black' | 'mono'

let fontBytesPromise: Promise<Partial<Record<FontKey, Uint8Array>>> | null = null

async function fetchBytes(url: string): Promise<Uint8Array | null> {
  try {
    const ctrl = new AbortController()
    const kill = setTimeout(() => ctrl.abort(), 12000)
    const res = await fetch(url, { signal: ctrl.signal }).finally(() => clearTimeout(kill))
    if (!res.ok) return null
    return new Uint8Array(await res.arrayBuffer())
  } catch {
    return null
  }
}

function loadFontBytes(): Promise<Partial<Record<FontKey, Uint8Array>>> {
  if (!fontBytesPromise) {
    fontBytesPromise = Promise.all(
      (Object.keys(FONT_URLS) as FontKey[]).map(async (k) => [k, await fetchBytes(FONT_URLS[k])] as const)
    ).then((pairs) => {
      const out: Partial<Record<FontKey, Uint8Array>> = {}
      for (const [k, b] of pairs) if (b) out[k] = b
      // Eksik varsa bir sonraki istekte yeniden denensin.
      if (pairs.some(([, b]) => !b)) fontBytesPromise = null
      return out
    })
  }
  return fontBytesPromise
}

type FontSet = {
  get: (w: Weight) => PDFFont
  fallback: (w: Weight) => PDFFont
  has: (f: PDFFont, cp: number) => boolean
  /** Hiç özel font yüklenemediyse (Helvetica): Türkçe karakterler sadeleştirilir. */
  standardOnly: boolean
}

async function embedFonts(doc: PDFDocument): Promise<FontSet> {
  doc.registerFontkit(fontkit)
  const bytes = await loadFontBytes()
  const embedded: Partial<Record<FontKey, PDFFont>> = {}
  for (const k of Object.keys(bytes) as FontKey[]) {
    try {
      embedded[k] = await doc.embedFont(bytes[k]!, { subset: true })
    } catch {
      /* bozuk dosya: yedeğe düşer */
    }
  }
  const helv = await doc.embedFont(StandardFonts.Helvetica)
  const helvB = await doc.embedFont(StandardFonts.HelveticaBold)
  const fbR = embedded.fbRegular ?? embedded.regular ?? helv
  const fbB = embedded.fbBold ?? embedded.bold ?? helvB
  const pick: Record<Weight, PDFFont> = {
    regular: embedded.regular ?? fbR,
    medium: embedded.medium ?? embedded.regular ?? fbR,
    semibold: embedded.semibold ?? embedded.bold ?? fbB,
    bold: embedded.bold ?? fbB,
    black: embedded.black ?? embedded.bold ?? fbB,
    mono: embedded.mono ?? embedded.black ?? fbB,
  }
  const sets = new Map<PDFFont, Set<number>>()
  const has = (f: PDFFont, cp: number) => {
    if (f === helv || f === helvB) return cp < 256
    let s = sets.get(f)
    if (!s) {
      s = new Set(f.getCharacterSet())
      sets.set(f, s)
    }
    return s.has(cp)
  }
  const isBoldish = (w: Weight) => w === 'semibold' || w === 'bold' || w === 'black' || w === 'mono'
  return {
    get: (w) => pick[w],
    fallback: (w) => (isBoldish(w) ? fbB : fbR),
    has,
    standardOnly: pick.regular === helv,
  }
}

const TR_ASCII: Record<string, string> = { ı: 'i', İ: 'I', ş: 's', Ş: 'S', ğ: 'g', Ğ: 'G', '₺': 'TL' }
function toStandard(text: string): string {
  return text.replace(/[ıİşŞğĞ₺]/g, (c) => TR_ASCII[c] ?? c).replace(/[^\x20-\xff]/g, '?')
}

// ── Metin ────────────────────────────────────────────────────────────────────
type TStyle = { w: Weight; size: number; color: Color; track?: number; lh?: number }

class Typo {
  constructor(private fonts: FontSet) {}

  private runs(text: string, w: Weight): Array<{ t: string; f: PDFFont }> {
    const src = this.fonts.standardOnly ? toStandard(text) : text
    const primary = this.fonts.get(w)
    const fb = this.fonts.fallback(w)
    const out: Array<{ t: string; f: PDFFont }> = []
    for (const ch of src) {
      const cp = ch.codePointAt(0) ?? 32
      const f = this.fonts.has(primary, cp) || !this.fonts.has(fb, cp) ? primary : fb
      const last = out[out.length - 1]
      if (last && last.f === f) last.t += ch
      else out.push({ t: ch, f })
    }
    return out
  }

  width(text: string, s: TStyle): number {
    let w = 0
    let n = 0
    for (const r of this.runs(text, s.w)) {
      w += r.f.widthOfTextAtSize(r.t, s.size)
      n += [...r.t].length
    }
    return w + (s.track ? s.track * s.size * Math.max(0, n - 1) : 0)
  }

  lineHeight(s: TStyle): number {
    return s.lh ?? s.size * 1.42
  }

  /** Kelime kaydırma; tek başına sığmayan uzun kelime harf harf bölünür. */
  wrap(text: string, s: TStyle, maxW: number): string[] {
    const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
    const lines: string[] = []
    let cur = ''
    const pushWord = (word: string) => {
      if (this.width(word, s) <= maxW) return word
      let part = ''
      for (const ch of word) {
        if (part && this.width(part + ch, s) > maxW) {
          lines.push(part)
          part = ch
        } else part += ch
      }
      return part
    }
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word
      if (this.width(next, s) <= maxW) cur = next
      else {
        if (cur) lines.push(cur)
        cur = pushWord(word)
      }
    }
    if (cur) lines.push(cur)
    return lines.length ? lines : ['']
  }

  /** Satır kutusunun üstü `top` (sayfa üstünden) olacak şekilde çizer. */
  draw(page: PDFPage, text: string, x: number, top: number, s: TStyle) {
    const lh = this.lineHeight(s)
    const baseline = PAGE_H - (top + lh / 2 + s.size * 0.36)
    let cx = x
    if (s.track) page.pushOperators(setCharacterSpacing(s.track * s.size))
    for (const r of this.runs(text, s.w)) {
      page.drawText(r.t, { x: cx, y: baseline, size: s.size, font: r.f, color: s.color })
      cx += r.f.widthOfTextAtSize(r.t, s.size) + (s.track ? s.track * s.size * [...r.t].length : 0)
    }
    if (s.track) page.pushOperators(setCharacterSpacing(0))
  }

  /** Çok satırlı paragraf; toplam yüksekliği döndürür. */
  para(page: PDFPage | null, text: string, x: number, top: number, s: TStyle, maxW: number, align: 'left' | 'center' = 'left'): number {
    const lines = this.wrap(text, s, maxW)
    const lh = this.lineHeight(s)
    if (page) {
      lines.forEach((ln, i) => {
        const dx = align === 'center' ? (maxW - this.width(ln, s)) / 2 : 0
        this.draw(page, ln, x + dx, top + i * lh, s)
      })
    }
    return lines.length * lh
  }
}

// ── Çizim yardımcıları (koordinatlar sayfa ÜSTÜNDEN) ─────────────────────────
function roundedPath(w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  return `M ${rr},0 H ${w - rr} Q ${w},0 ${w},${rr} V ${h - rr} Q ${w},${h} ${w - rr},${h} H ${rr} Q 0,${h} 0,${h - rr} V ${rr} Q 0,0 ${rr},0 Z`
}

function rrect(page: PDFPage, x: number, top: number, w: number, h: number, r: number, o: { fill?: Color; border?: Color; bw?: number; opacity?: number }) {
  page.drawSvgPath(roundedPath(w, h, r), {
    x,
    y: PAGE_H - top,
    color: o.fill,
    borderColor: o.border,
    borderWidth: o.border ? (o.bw ?? 0.75) : undefined,
    opacity: o.opacity,
  })
}

/** shadow-[0_2px_8px] / shadow-[0_4px_20px] karşılığı: yumuşak, katmanlı gölge + beyaz kart + ince kenar. */
function card(page: PDFPage, top: number, h: number, strong = false) {
  // Geniş ve çok soluk katmandan dar ve koyu katmana: bulanık gölgeye yakın, kenarda halka bırakmaz.
  const layers: Array<[number, number, number]> = strong
    ? [[9, 3, 0.006], [7, 3, 0.008], [5, 2.5, 0.011], [3.5, 2, 0.014], [2, 1.5, 0.018], [0.8, 1, 0.022]]
    : [[4.5, 2, 0.006], [3, 1.6, 0.01], [1.8, 1.2, 0.015], [0.7, 0.8, 0.02]]
  for (const [spread, dy, op] of layers) {
    rrect(page, COL_X - spread, top - spread + dy, COL_W + spread * 2, h + spread * 2, R_CARD + spread, { fill: INK, opacity: op })
  }
  rrect(page, COL_X, top, COL_W, h, R_CARD, { fill: WHITE, border: BORDER, bw: 0.75 })
}

function hline(page: PDFPage, x: number, top: number, w: number) {
  page.drawLine({ start: { x, y: PAGE_H - top }, end: { x: x + w, y: PAGE_H - top }, thickness: 0.75, color: BORDER })
}

/** lucide-react ikonları (24×24, stroke 2) — sayfadakiyle aynı çizim. */
const circle = (cx: number, cy: number, r: number) => `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`
const ICONS: Record<string, string[]> = {
  partyPopper: [
    'M5.8 11.3 2 22l10.7-3.79',
    'M4 3h.01',
    'M22 8h.01',
    'M15 2h.01',
    'M22 20h.01',
    'm22 2-2.24.75a2.9 2.9 0 0 0-1.96 3.12c.1.86-.57 1.63-1.45 1.63h-.38c-.86 0-1.6.6-1.76 1.44L14 10',
    'm22 13-.82-.33c-.86-.34-1.82.2-1.98 1.11c-.11.7-.72 1.22-1.43 1.22H17',
    'm11 2 .33.82c.34.86-.2 1.82-1.11 1.98C9.52 4.9 9 5.52 9 6.23V7',
    'M11 13c1.93 1.93 2.83 4.17 2 5-.83.83-3.07-.07-5-2-1.93-1.93-2.83-4.17-2-5 .83-.83 3.07.07 5 2Z',
  ],
  mapPin: ['M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0', circle(12, 10, 3)],
  clock: [circle(12, 12, 10), 'M12 6v6l4 2'],
  utensils: [
    'm16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8',
    'M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7',
    'm2.1 21.8 6.4-6.3',
    'm19 5-7 7',
  ],
  backpack: [
    'M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
    'M8 10h8',
    'M8 18h8',
    'M8 22v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6',
    'M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2',
  ],
  check: [circle(12, 12, 10), 'm9 12 2 2 4-4'],
  message: ['M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719'],
}

function icon(page: PDFPage, name: keyof typeof ICONS, x: number, top: number, size: number, color: Color) {
  for (const d of ICONS[name]) {
    page.drawSvgPath(d, {
      x,
      y: PAGE_H - top,
      scale: size / 24,
      borderColor: color,
      borderWidth: 2,
      borderLineCap: LineCapStyle.Round,
    })
  }
}

/** Dikey (üstten alta) yumuşak renk geçişi — hero arka planı. */
function vGradient(page: PDFPage, top: number, h: number, from: Color, to: Color) {
  const steps = 60
  const a = from as unknown as { red: number; green: number; blue: number }
  const b = to as unknown as { red: number; green: number; blue: number }
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    page.drawRectangle({
      x: 0,
      y: PAGE_H - top - (i + 1) * (h / steps),
      width: PAGE_W,
      height: h / steps + 0.6,
      color: rgb(a.red + (b.red - a.red) * t, a.green + (b.green - a.green) * t, a.blue + (b.blue - a.blue) * t),
    })
  }
}

/** Yatay renk geçişli, yuvarlak köşeli düğme (WhatsApp) — geçiş, yuvarlak yola kırpılarak çizilir. */
function hGradientRounded(page: PDFPage, x: number, top: number, w: number, h: number, r: number, from: Color, to: Color) {
  const a = from as unknown as { red: number; green: number; blue: number }
  const b = to as unknown as { red: number; green: number; blue: number }
  const yb = PAGE_H - top - h
  page.pushOperators(
    pushGraphicsState(),
    moveTo(x + r, yb),
    lineTo(x + w - r, yb),
    appendQuadraticCurve(x + w, yb, x + w, yb + r),
    lineTo(x + w, yb + h - r),
    appendQuadraticCurve(x + w, yb + h, x + w - r, yb + h),
    lineTo(x + r, yb + h),
    appendQuadraticCurve(x, yb + h, x, yb + h - r),
    lineTo(x, yb + r),
    appendQuadraticCurve(x, yb, x + r, yb),
    closePath(),
    clip(),
    endPath()
  )
  const steps = 64
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    page.drawRectangle({
      x: x + (i * w) / steps,
      y: yb,
      width: w / steps + 0.6,
      height: h,
      color: rgb(a.red + (b.red - a.red) * t, a.green + (b.green - a.green) * t, a.blue + (b.blue - a.blue) * t),
    })
  }
  page.pushOperators(popGraphicsState())
}

function addLink(page: PDFPage, x: number, top: number, w: number, h: number, url: string) {
  if (!/^https?:\/\//i.test(url)) return
  const ctx = page.doc.context
  const annot = ctx.register(
    ctx.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: [x, PAGE_H - top - h, x + w, PAGE_H - top],
      Border: [0, 0, 0],
      A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) },
    })
  )
  page.node.addAnnot(annot)
}

/** QR'ı vektör kareler olarak çizer (her yakınlaştırmada ve baskıda keskin). */
function drawQr(page: PDFPage, payload: string, x: number, top: number, size: number) {
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' })
  const n = qr.modules.size
  const cell = size / n
  for (let row = 0; row < n; row++) {
    let col = 0
    while (col < n) {
      if (!qr.modules.get(row, col)) {
        col++
        continue
      }
      let end = col
      while (end + 1 < n && qr.modules.get(row, end + 1)) end++
      page.drawRectangle({
        x: x + col * cell,
        y: PAGE_H - top - (row + 1) * cell,
        width: (end - col + 1) * cell + 0.05,
        height: cell + 0.05,
        color: rgb(0, 0, 0),
      })
      col = end + 1
    }
  }
}

function money(amount: number, currency: string): string {
  const symbol = currency === 'TRY' ? '₺' : currency
  return `${amount.toLocaleString('tr-TR')} ${symbol}`
}

async function tryEmbedImage(doc: PDFDocument, url: string | null | undefined): Promise<PDFImage | null> {
  if (!url) return null
  const bytes = await fetchBytes(url)
  if (!bytes) return null
  try {
    return await doc.embedPng(bytes)
  } catch {
    try {
      return await doc.embedJpg(bytes)
    } catch {
      return null
    }
  }
}

// ── Bloklar ──────────────────────────────────────────────────────────────────
type Block = { h: number; draw: (page: PDFPage, top: number) => void }

export async function generateBookingTicketPdf(data: BookingConfirmationData, opts: BookingTicketPdfOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const fonts = await embedFonts(doc)
  const T = new Typo(fonts)
  const ui: BookingConfirmationUi = getBookingConfirmationUi(data.locale)
  const upperLocale = data.locale === 'tr' ? 'tr-TR' : data.locale === 'de' ? 'de-DE' : data.locale === 'ru' ? 'ru-RU' : 'en-US'
  const up = (s: string) => s.toLocaleUpperCase(upperLocale)
  const logo = await tryEmbedImage(doc, opts.logoUrl)
  const siteUrl = (opts.siteUrl ?? '').replace(/\/$/, '')
  const siteHost = siteUrl.replace(/^https?:\/\//, '')

  doc.setTitle(`${data.tourTitle} · #${data.reference}`)
  doc.setAuthor(siteHost || 'Poseidon')

  const cancelled = data.isCancelled
  const failed = data.isFailed
  const showQr = !cancelled && !failed && !!opts.qrPayload
  const customerName = data.guests[0]?.name ?? '—'

  // Stiller (sayfadaki sınıfların karşılığı)
  const S = {
    label: { w: 'bold', size: 8.5, color: Z500, track: 0.025, lh: 12 } as TStyle, // text-[11px] font-bold uppercase tracking-wide
    smallLabel: { w: 'bold', size: 7.6, color: Z500, track: 0.025, lh: 11 } as TStyle, // text-[10px]
    body: { w: 'medium', size: 10.5, color: INK, lh: 15 } as TStyle, // text-sm font-medium
    bodyMuted: { w: 'regular', size: 10.5, color: Z500, lh: 15 } as TStyle, // text-sm text-zinc-500
    bodyBold: { w: 'bold', size: 10.5, color: INK, lh: 15 } as TStyle,
    bodySemi: { w: 'semibold', size: 10.5, color: INK, lh: 15 } as TStyle,
    xsMuted: { w: 'regular', size: 9, color: Z500, lh: 12.5 } as TStyle, // text-xs text-zinc-500
    link: { w: 'semibold', size: 10.5, color: PRIMARY, lh: 15 } as TStyle,
  }

  const inner = COL_W - 38 // p-6
  const innerSm = COL_W - 32 // p-5

  // ── Ana kart: kod + QR, misafir / tur, tutar ──
  const qrBox = 82
  const codeStyle: TStyle = { w: 'mono', size: 22, color: INK, track: 0.02, lh: 28 }
  const codeText = `#${data.reference}`
  const codeMaxW = inner - (showQr ? qrBox + 14 : 0)
  while (codeStyle.size > 13 && T.width(codeText, codeStyle) > codeMaxW) codeStyle.size -= 1
  const colW = (inner - 12) / 2
  const measureGrid = () => {
    const left = S.label.lh! + 2 + T.para(null, customerName, 0, 0, S.bodyBold, colW) + T.para(null, data.dateFormatted, 0, 0, S.bodyMuted, colW)
    const paxLine = `${ui.guestCountLabel(data.totalPax)}${data.className ? ` · ${data.className}` : ''}`
    const mealLine = data.mealCounts.length > 0 ? `${ui.mealLabel}: ${data.mealCounts.map((m) => `${m.label} × ${m.count}`).join(', ')}` : ''
    const right =
      S.label.lh! + 2 +
      T.para(null, data.tourTitle, 0, 0, { ...S.bodyBold, lh: 14.5 }, colW) +
      T.para(null, paxLine, 0, 0, S.bodyMuted, colW) +
      (mealLine ? T.para(null, mealLine, 0, 0, S.bodyMuted, colW) : 0)
    return { h: Math.max(left, right), paxLine, mealLine }
  }
  const grid = measureGrid()
  const headH = Math.max(showQr ? qrBox : 0, S.label.lh! + 4 + codeStyle.lh!)
  const showMoney = !cancelled && !failed
  const pill =
    data.isPaid && !data.hasDepositRemaining
      ? { text: ui.paidBadge, ...PILL.paid }
      : data.isPaid && data.hasDepositRemaining
        ? { text: ui.depositPaidBadge, ...PILL.deposit }
        : data.isPendingCash
          ? { text: ui.cashDueBadge, ...PILL.cash }
          : { text: ui.pendingBadge, ...PILL.pending }
  const depositRows = data.isPaid && data.hasDepositRemaining
  const noteH = depositRows ? T.para(null, ui.remainingCashNote, 0, 0, S.xsMuted, inner) : 0
  const moneyH = showMoney ? 15 + 12 + 22 + (depositRows ? 9 + 15 + 4 + noteH : 0) : 0
  const mainH = 19 + headH + (showQr ? 6 + 12.5 : 0) + 15 + 12 + grid.h + moneyH + 19

  const mainCard: Block = {
    h: mainH,
    draw: (page, top) => {
      card(page, top, mainH, true)
      const x = COL_X + 19
      let y = top + 19
      // Kod (dikeyde QR'a ortalı) + QR
      const codeBlockH = S.label.lh! + 4 + codeStyle.lh!
      const codeTop = y + (headH - codeBlockH) / 2
      T.draw(page, up(ui.reservationCode), x, codeTop, S.label)
      T.draw(page, codeText, x, codeTop + S.label.lh! + 4, codeStyle)
      if (showQr) {
        const qx = COL_X + COL_W - 19 - qrBox
        rrect(page, qx, y, qrBox, qrBox, 9, { fill: WHITE, border: BORDER, bw: 0.75 })
        drawQr(page, opts.qrPayload, qx + 6, y + 6, qrBox - 12)
      }
      y += headH
      if (showQr) {
        y += 6
        T.draw(page, ui.scanHint, x, y, S.xsMuted)
        y += 12.5
      }
      y += 15
      hline(page, x, y, inner)
      y += 12
      // Misafir
      let ly = y
      T.draw(page, up(ui.guestLabel), x, ly, S.label)
      ly += S.label.lh! + 2
      ly += T.para(page, customerName, x, ly, S.bodyBold, colW)
      T.para(page, data.dateFormatted, x, ly, S.bodyMuted, colW)
      // Tur
      const rx = x + colW + 12
      let ry = y
      T.draw(page, up(ui.tourLabel), rx, ry, S.label)
      ry += S.label.lh! + 2
      ry += T.para(page, data.tourTitle, rx, ry, { ...S.bodyBold, lh: 14.5 }, colW)
      ry += T.para(page, grid.paxLine, rx, ry, S.bodyMuted, colW)
      if (grid.mealLine) T.para(page, grid.mealLine, rx, ry, S.bodyMuted, colW)
      y += grid.h
      if (showMoney) {
        y += 15
        hline(page, x, y, inner)
        y += 12
        // Tutar + durum rozeti
        const priceStyle: TStyle = { w: 'black', size: 15.5, color: INK, lh: 22 }
        T.draw(page, money(data.totalPrice, data.currency), x, y, priceStyle)
        const pillStyle: TStyle = { w: 'bold', size: 9, color: pill.fg, track: 0.025, lh: 12 }
        const ptxt = up(pill.text)
        const pw = 9 + 10.5 + 4.5 + T.width(ptxt, pillStyle) + 9
        const ph = 21
        const px = COL_X + COL_W - 19 - pw
        const py = y + (22 - ph) / 2
        rrect(page, px, py, pw, ph, ph / 2, { fill: pill.bg })
        icon(page, 'check', px + 9, py + (ph - 10.5) / 2, 10.5, pill.fg)
        T.draw(page, ptxt, px + 9 + 10.5 + 4.5, py + (ph - 12) / 2, pillStyle)
        y += 22
        if (depositRows) {
          y += 9
          T.draw(page, ui.remainingCashLabel, x, y, { ...S.bodySemi, color: Z600 })
          const amt = money(data.remainingAtDoor, data.currency)
          T.draw(page, amt, COL_X + COL_W - 19 - T.width(amt, S.bodyBold), y, S.bodyBold)
          y += 15 + 4
          T.para(page, ui.remainingCashNote, x, y, S.xsMuted, inner)
        }
      }
    },
  }

  const blocks: Block[] = [mainCard]
  const live = !cancelled && !failed

  // ── Misafir listesi ──
  if (live && data.guests.length > 0) {
    const rowH = 19
    const h = 16 + S.label.lh! + 9 + data.guests.length * rowH + (data.guests.length - 1) * 7 + 16
    blocks.push({
      h,
      draw: (page, top) => {
        card(page, top, h)
        const x = COL_X + 16
        let y = top + 16
        T.draw(page, up(ui.guestListTitle), x, y, S.label)
        y += S.label.lh! + 9
        for (const g of data.guests) {
          T.draw(page, g.name, x, y + (rowH - 15) / 2, S.bodySemi)
          if (g.mealLabel) {
            const ps: TStyle = { w: 'semibold', size: 9, color: Z600, lh: 12 }
            const pw = T.width(g.mealLabel, ps) + 15
            const px = COL_X + COL_W - 16 - pw
            rrect(page, px, y, pw, rowH, rowH / 2, { fill: Z100 })
            T.draw(page, g.mealLabel, px + 7.5, y + (rowH - 12) / 2, ps)
          }
          y += rowH + 7
        }
      },
    })
  }

  // ── Toplanma noktası + biniş saatleri ──
  if (live && !data.isYachtDeposit) {
    const addrW = innerSm - 18
    const addrH = T.para(null, data.meetingPoint || '—', 0, 0, S.body, addrW)
    const mapH = data.mapLink ? 6 + 15 : 0
    const timesH = 15 + 12 + 11 + 3 + 17
    const h = 16 + S.label.lh! + 6 + addrH + mapH + timesH + 16
    blocks.push({
      h,
      draw: (page, top) => {
        card(page, top, h)
        const x = COL_X + 16
        let y = top + 16
        T.draw(page, up(ui.whereTitle), x, y, S.label)
        y += S.label.lh! + 6
        icon(page, 'mapPin', x, y + 1.5, 12, Z400)
        y += T.para(page, data.meetingPoint || '—', x + 18, y, S.body, addrW)
        if (data.mapLink) {
          y += 6
          T.draw(page, ui.viewOnMap, x, y, S.link)
          addLink(page, x, y, T.width(ui.viewOnMap, S.link), 15, data.mapLink)
          y += 15
        }
        y += 15
        hline(page, x, y, innerSm)
        y += 12
        const cols: Array<[string, string | undefined, boolean]> = [
          [ui.boardingStartLabel, data.boardingStartTime, true],
          [ui.latestBoardingLabel, data.latestBoardingTime, false],
          [ui.departureTimeLabel, data.time, false],
        ]
        const cw = innerSm / 3
        cols.forEach(([label, value, withIcon], i) => {
          const cx = x + i * cw
          const ltxt = up(label)
          const lw = T.width(ltxt, S.smallLabel) + (withIcon ? 9.5 + 3 : 0)
          let lx = cx + (cw - lw) / 2
          if (withIcon) {
            icon(page, 'clock', lx, y + 1, 9.5, Z500)
            lx += 9.5 + 3
          }
          T.draw(page, ltxt, lx, y, S.smallLabel)
          const vs: TStyle = { w: 'bold', size: 12, color: INK, lh: 17 }
          const v = value ?? '—'
          T.draw(page, v, cx + (cw - T.width(v, vs)) / 2, y + 11 + 3, vs)
        })
      },
    })

    // ── Yiyecek & içecek / Getirmeniz gerekenler (ikon kutulu) ──
    const iconCard = (name: keyof typeof ICONS, title: string, text: string, sub?: string): Block => {
      const tx = 27 + 9
      const tw = innerSm - tx
      const textH = T.para(null, text, 0, 0, S.body, tw)
      const subH = sub ? 6 + T.para(null, sub, 0, 0, S.bodyMuted, tw) : 0
      const contentH = Math.max(27, S.label.lh! + 3 + textH + subH)
      const h = 16 + contentH + 16
      return {
        h,
        draw: (page, top) => {
          card(page, top, h)
          const x = COL_X + 16
          const y = top + 16
          rrect(page, x, y, 27, 27, 9, { fill: Z100 })
          icon(page, name, x + 7.5, y + 7.5, 12, Z500)
          let ty = y
          T.draw(page, up(title), x + tx, ty, S.label)
          ty += S.label.lh! + 3
          ty += T.para(page, text, x + tx, ty, S.body, tw)
          if (sub) T.para(page, sub, x + tx, ty + 6, S.bodyMuted, tw)
        },
      }
    }
    blocks.push(iconCard('utensils', ui.foodDrinkTitle, ui.foodDrinkPolicyText))
    blocks.push(iconCard('backpack', ui.whatToBringTitle, ui.whatToBringText, ui.equipmentProvidedText))
  }

  // ── Sorunuz mu var? (WhatsApp) ──
  if (data.whatsappHref) {
    const btnH = 33
    const h = 16 + S.label.lh! + 9 + btnH + 16
    const href = data.whatsappHref
    blocks.push({
      h,
      draw: (page, top) => {
        card(page, top, h)
        const x = COL_X + 16
        let y = top + 16
        T.draw(page, up(ui.needHelpTitle), x, y, S.label)
        y += S.label.lh! + 9
        // linear-gradient(90deg, #25d366 → #128c7e), rounded-xl
        hGradientRounded(page, x, y, innerSm, btnH, 9, hex('#25d366'), hex('#128c7e'))
        const bs: TStyle = { w: 'bold', size: 10.5, color: WHITE, lh: 15 }
        const tw = 13.5 + 6 + T.width(ui.whatsappCta, bs)
        const bx = x + (innerSm - tw) / 2
        icon(page, 'message', bx, y + (btnH - 13.5) / 2, 13.5, WHITE)
        T.draw(page, ui.whatsappCta, bx + 13.5 + 6, y + (btnH - 15) / 2, bs)
        addLink(page, x, y, innerSm, btnH, href)
      },
    })
  }

  // ── Sayfa 1: üst bar (logo) + hero ──
  const title = cancelled
    ? ui.cancelledTitle
    : failed
      ? ui.failedTitle
      : data.isPaid
        ? ui.paidTitle(data.customerFirstName)
        : data.isPendingCash
          ? ui.pendingCashTitle(data.customerFirstName)
          : ui.pendingTitle(data.customerFirstName)
  const subtitle = cancelled
    ? ui.cancelledSubtitle
    : failed
      ? ui.failedSubtitle
      : data.isPaid
        ? ui.paidSubtitle
        : data.isPendingCash
          ? ui.pendingCashSubtitle
          : ui.pendingSubtitle
  const tourLine = `${data.tourTitle} · ${data.dateFormatted}${data.time ? ` · ${data.time}` : ''}`

  const titleStyle: TStyle = { w: 'black', size: 21, color: INK, lh: 28 }
  const subStyle: TStyle = { w: 'regular', size: 10.5, color: Z600, lh: 15 }
  const tourStyle: TStyle = { w: 'semibold', size: 10.5, color: Z500, lh: 15 }

  const pages: PDFPage[] = []
  const newPage = (first: boolean): { page: PDFPage; y: number } => {
    const page = doc.addPage([PAGE_W, PAGE_H])
    pages.push(page)
    const barTop = 24
    const logoH = 22
    if (first) {
      // Hero yüksekliği önce ölçülür, geçiş arka planı onun altına kadar uzar.
      const heroTop = barTop + logoH + 14
      const heroH =
        44 + 12 + T.para(null, title, 0, 0, titleStyle, 336) + 6 + T.para(null, subtitle, 0, 0, subStyle, 288) + (live ? 9 + T.para(null, tourLine, 0, 0, tourStyle, COL_W) : 0) + 36
      vGradient(page, 0, heroTop + heroH, hex('#e3f0fb'), WHITE)
    }
    if (logo) {
      const w = (logo.width / logo.height) * logoH
      page.drawImage(logo, { x: COL_X, y: PAGE_H - barTop - logoH, width: w, height: logoH })
    }
    const right = first ? siteHost : `#${data.reference}`
    if (right) {
      const rs: TStyle = { w: first ? 'medium' : 'mono', size: first ? 9 : 10, color: Z500, lh: 14 }
      T.draw(page, right, COL_X + COL_W - T.width(right, rs), barTop + (logoH - 14) / 2, rs)
    }
    return { page, y: barTop + logoH + (first ? 14 : 20) }
  }

  let { page, y } = newPage(true)

  // Hero
  {
    const iconSize = 44
    const cx = PAGE_W / 2
    page.drawCircle({ x: cx, y: PAGE_H - y - iconSize / 2 - 1.2, size: iconSize / 2 + 0.6, color: INK, opacity: 0.05 })
    page.drawCircle({ x: cx, y: PAGE_H - y - iconSize / 2, size: iconSize / 2, color: WHITE })
    icon(page, 'partyPopper', cx - 11, y + iconSize / 2 - 11, 22, PRIMARY)
    y += iconSize + 12
    y += T.para(page, title, (PAGE_W - 336) / 2, y, titleStyle, 336, 'center')
    y += 6
    y += T.para(page, subtitle, (PAGE_W - 288) / 2, y, subStyle, 288, 'center')
    if (live) {
      y += 9
      y += T.para(page, tourLine, COL_X, y, tourStyle, COL_W, 'center')
    }
    y += 36 - 24 // kart hero'nun altına biner (-mt-8)
  }

  for (const b of blocks) {
    if (y + b.h > PAGE_H - BOTTOM && y > 120) {
      ;({ page, y } = newPage(false))
    }
    b.draw(page, y)
    y += b.h + GAP
  }

  // Alt bilgi: site + sayfa numarası
  pages.forEach((p, i) => {
    const txt = [siteHost, pages.length > 1 ? `${i + 1}/${pages.length}` : ''].filter(Boolean).join('  ·  ')
    if (!txt) return
    const fs: TStyle = { w: 'regular', size: 8, color: Z400, lh: 12 }
    const w = T.width(txt, fs)
    T.draw(p, txt, (PAGE_W - w) / 2, PAGE_H - 28, fs)
    if (siteUrl) addLink(p, (PAGE_W - w) / 2, PAGE_H - 28, T.width(siteHost, fs), 12, siteUrl)
  })

  return doc.save()
}
