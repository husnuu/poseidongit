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
import { formatMoney } from '@/lib/money'
import { fetchStaticMapPng } from '@/lib/staticMapImage'
import { getBookingConfirmationUi, type BookingConfirmationUi } from '@/components/booking-confirmation/bookingConfirmationUi'

/**
 * PDF bilet — sitedeki bilet sayfasıyla (/bilet/[id]) ve e-postalarla aynı düzen: logo, mavi başlık,
 * tur fotoğrafı, tarih | kalkış, kesik çizgili biniş kartı, ince çizgiyle ayrılan bölümler.
 * Veri ve metinler bilet sayfasınınkiyle aynıdır; butonlar PDF'te anlamsız olduğu için yok.
 * Bölümler sayfaya sığmazsa bütün olarak sonraki sayfaya geçer.
 */

export type BookingTicketPdfOptions = {
  /** QR içeriği — sitedeki QR ile aynı (bilet erişim linki). */
  qrPayload: string
  logoUrl?: string | null
  /** Alt bilgi ve bağlantı için site adresi (https://…). */
  siteUrl?: string | null
}

// ── Ölçüler: A4 ─────────────────────────────────────────────────────────────
const PAGE_W = 595.28
const PAGE_H = 841.89
const COL_W = 479
const COL_X = (PAGE_W - COL_W) / 2
const TOP = 34
const BOTTOM = 44 // alt bilgi için ayrılan alan
const R = 11

// ── Renkler: bilet sayfasındakiler ───────────────────────────────────────────
const hex = (h: string): Color => {
  const n = parseInt(h.replace('#', ''), 16)
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}
const INK = hex('#131719')
const BODY = hex('#58595b')
const MUTED = hex('#6b7280')
const ICON = hex('#52565c')
const LINE = hex('#e4e8ec')
const BORDER = hex('#dfe3e8')
const PRIMARY = hex('#2168b8')
const WHITE = rgb(1, 1, 1)

// ── Fontlar: süreç başına bir kez indirilir ──────────────────────────────────
const JAKARTA = 'https://cdn.jsdelivr.net/gh/tokotype/PlusJakartaSans@2.7.1/fonts/ttf/PlusJakartaSans'
const DEJAVU = 'https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf'
const FONT_URLS = {
  regular: `${JAKARTA}-Regular.ttf`,
  medium: `${JAKARTA}-Medium.ttf`,
  bold: `${JAKARTA}-Bold.ttf`,
  black: `${JAKARTA}-ExtraBold.ttf`,
  // Yedek: ₺ simgesi ve Kiril harfleri Plus Jakarta'da yok.
  fbRegular: `${DEJAVU}/DejaVuSans.ttf`,
  fbBold: `${DEJAVU}/DejaVuSans-Bold.ttf`,
} as const
type FontKey = keyof typeof FONT_URLS
type Weight = 'regular' | 'medium' | 'bold' | 'black'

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
    bold: embedded.bold ?? fbB,
    black: embedded.black ?? embedded.bold ?? fbB,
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
  const isBoldish = (w: Weight) => w === 'bold' || w === 'black'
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

function hline(page: PDFPage, x: number, top: number, w: number) {
  page.drawLine({ start: { x, y: PAGE_H - top }, end: { x: x + w, y: PAGE_H - top }, thickness: 0.75, color: LINE })
}

function vline(page: PDFPage, x: number, top: number, h: number) {
  page.drawLine({ start: { x, y: PAGE_H - top }, end: { x, y: PAGE_H - top - h }, thickness: 0.75, color: LINE })
}

/** lucide-react ikonları (24×24) — bilet sayfasındakiyle aynı çizim. */
const circle = (cx: number, cy: number, r: number) => `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`
const ICONS = {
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
  lifeBuoy: [circle(12, 12, 10), 'm4.93 4.93 4.24 4.24', 'm14.83 9.17 4.24-4.24', 'm14.83 14.83 4.24 4.24', 'm9.17 14.83-4.24 4.24', circle(12, 12, 4)],
  phone: [
    'M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384',
  ],
  message: ['M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719'],
  mail: ['m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7', 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'],
} satisfies Record<string, string[]>
type IconName = keyof typeof ICONS

function icon(page: PDFPage, name: IconName, x: number, top: number, size: number) {
  for (const d of ICONS[name]) {
    page.drawSvgPath(d, { x, y: PAGE_H - top, scale: size / 24, borderColor: ICON, borderWidth: 1.75, borderLineCap: LineCapStyle.Round })
  }
}

/** Görseli kutuyu dolduracak şekilde, yuvarlak köşeyle kırparak çizer. */
function coverImage(page: PDFPage, img: PDFImage, x: number, top: number, w: number, h: number, r: number) {
  const yb = PAGE_H - top - h
  const k = Math.max(w / img.width, h / img.height)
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
  page.drawImage(img, { x: x + (w - img.width * k) / 2, y: yb + (h - img.height * k) / 2, width: img.width * k, height: img.height * k })
  page.pushOperators(popGraphicsState())
}

function addLink(page: PDFPage, x: number, top: number, w: number, h: number, url: string) {
  if (!/^(https?:\/\/|tel:|mailto:)/i.test(url)) return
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

async function tryEmbedImage(doc: PDFDocument, source: string | Uint8Array | null | undefined): Promise<PDFImage | null> {
  if (!source) return null
  const bytes = typeof source === 'string' ? await fetchBytes(source) : source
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

/** Buluşma noktası haritası; PDF küçük kalsın diye JPG'ye çevrilir. */
async function mapImage(data: BookingConfirmationData, width: number, height: number): Promise<Uint8Array | null> {
  if (!data.map) return null
  const png = await fetchStaticMapPng({ lat: data.map.lat, lng: data.map.lng, width, height, zoom: 16, pin: true })
  if (!png) return null
  try {
    const { default: sharp } = await import('sharp')
    return new Uint8Array(await sharp(Buffer.from(png as ArrayBuffer)).flatten({ background: '#ffffff' }).jpeg({ quality: 84 }).toBuffer())
  } catch {
    return new Uint8Array(png as ArrayBuffer)
  }
}

// ── Bölümler ─────────────────────────────────────────────────────────────────
/** `page` null iken yalnızca yüksekliği ölçer; bölümün bittiği yeri döndürür. */
type Section = (page: PDFPage | null, top: number) => number

export async function generateBookingTicketPdf(data: BookingConfirmationData, opts: BookingTicketPdfOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const cancelled = data.isCancelled
  const failed = data.isFailed
  const live = !cancelled && !failed
  const onBoard = live && !data.isYachtDeposit
  const mapH = 128

  const [fonts, logo, photo, map] = await Promise.all([
    embedFonts(doc),
    tryEmbedImage(doc, opts.logoUrl),
    live ? tryEmbedImage(doc, data.tourPhotoUrl) : null,
    onBoard ? mapImage(data, COL_W, mapH).then((bytes) => tryEmbedImage(doc, bytes)) : null,
  ])
  const T = new Typo(fonts)
  const ui: BookingConfirmationUi = getBookingConfirmationUi(data.locale)
  const money = (amount: number) => formatMoney(amount, data.currency, data.locale)
  const siteUrl = (opts.siteUrl ?? '').replace(/\/$/, '')
  const siteHost = siteUrl.replace(/^https?:\/\//, '')

  doc.setTitle(`${data.tourTitle} · #${data.reference}`)
  doc.setAuthor(siteHost || 'Poseidon')

  const showQr = live && !!opts.qrPayload
  const S = {
    title: { w: 'black', size: 19, color: PRIMARY, lh: 25 },
    body: { w: 'regular', size: 10.5, color: BODY, lh: 16 },
    small: { w: 'regular', size: 9, color: MUTED, lh: 13 },
    strong: { w: 'bold', size: 10.5, color: INK, lh: 15 },
    value: { w: 'black', size: 14, color: INK, lh: 19 },
    code: { w: 'black', size: 19, color: PRIMARY, lh: 25, track: 0.02 },
    heading: { w: 'black', size: 11.5, color: INK, lh: 16, track: 0.01 },
    big: { w: 'black', size: 14, color: INK, lh: 18 },
  } satisfies Record<string, TStyle>

  const text = (page: PDFPage | null, value: string, x: number, y: number, style: TStyle, w = COL_W) =>
    y + T.para(page, value, x, y, style, w)
  const heading = (page: PDFPage | null, value: string, y: number) =>
    text(page, value.toLocaleUpperCase(data.locale), COL_X, y, S.heading)

  const depositOnly = data.isPaid && data.hasDepositRemaining
  const [title, subtitle] = cancelled
    ? [ui.cancelledTitle, ui.cancelledSubtitle]
    : failed
      ? [ui.failedTitle, ui.failedSubtitle]
      : data.isPaid
        ? [ui.paidTitle(data.customerFirstName), depositOnly ? ui.depositSubtitle : ui.paidSubtitle]
        : data.isPendingCash
          ? [ui.pendingCashTitle(data.customerFirstName), ui.pendingCashSubtitle]
          : [ui.pendingTitle(data.customerFirstName), ui.pendingSubtitle]

  const sections: Section[] = []

  // ── Başlık, fotoğraf, tarih | kalkış ──
  sections.push((page, top) => {
    let y = text(page, title, COL_X, top, S.title)
    y = text(page, subtitle, COL_X, y + 5, S.body)
    if (photo) {
      const h = 138
      y += 16
      if (page) coverImage(page, photo, COL_X, y, COL_W, h, R)
      y += h
    }
    y += 18
    const half = COL_W / 2
    const cells = [
      { x: COL_X, label: ui.dateLabel, value: data.dateFormatted, sub: data.weekday },
      {
        x: COL_X + half + 18,
        label: ui.departureTimeLabel,
        value: data.time ?? '—',
        sub: onBoard && data.boardingStartTime ? ui.boardingFrom(data.boardingStartTime) : '',
      },
    ]
    let end = y
    for (const c of cells) {
      let cy = text(page, c.label, c.x, y, S.small, half - 18)
      cy = text(page, c.value, c.x, cy + 2, S.value, half - 18)
      if (c.sub) cy = text(page, c.sub, c.x, cy + 1, S.small, half - 18)
      end = Math.max(end, cy)
    }
    if (page) vline(page, COL_X + half, y, end - y)
    return end
  })

  // ── Biniş kartı: kesik çizginin sağında QR ──
  sections.push((page, top) => {
    const stubW = showQr ? 164 : 0
    const mainW = COL_W - stubW
    const pad = 20
    const classLine = [data.className, data.firstClassLocas.join(', ')].filter(Boolean).join(' · ')
    const lines = [
      [ui.tourLabel, data.tourTitle],
      [ui.reservationOwner, data.guests[0]?.name ?? '—'],
      [ui.guestsCount, data.guestsLine],
      [ui.classLabel, classLine],
    ].filter(([, value]) => value)
    const main = (p: PDFPage | null) => {
      let y = text(p, ui.reservationCode, COL_X + pad, top + pad, S.small, mainW - pad * 2)
      y = text(p, data.reference, COL_X + pad, y + 1, S.code, mainW - pad * 2)
      for (const [label, value] of lines) {
        y = text(p, label, COL_X + pad, y + 8, S.small, mainW - pad * 2)
        y = text(p, value, COL_X + pad, y, S.strong, mainW - pad * 2)
      }
      return y + pad
    }
    const qr = 118
    const hintW = stubW - 24
    const stubH = showQr ? qr + 8 + T.para(null, ui.scanHint, 0, 0, S.small, hintW) : 0
    const h = Math.max(main(null) - top, stubH + pad * 2)
    if (!page) return top + h
    rrect(page, COL_X, top, COL_W, h, R, { border: BORDER, bw: 0.9 })
    main(page)
    if (showQr) {
      const x = COL_X + mainW
      page.drawLine({
        start: { x, y: PAGE_H - top - 9 },
        end: { x, y: PAGE_H - top - h + 9 },
        thickness: 1.3,
        color: BORDER,
        dashArray: [5, 4],
      })
      // Kesik çizginin iki ucundaki çentik
      for (const [cy, clipTop] of [[top, top], [top + h, top + h - 8]] as const) {
        page.drawRectangle({ x: x - 7.4, y: PAGE_H - cy - 1, width: 14.8, height: 2, color: WHITE })
        page.drawSvgPath(clipTop === top ? 'M 0 0 A 7.4 7.4 0 0 0 14.8 0' : 'M 0 0 A 7.4 7.4 0 0 1 14.8 0', {
          x: x - 7.4,
          y: PAGE_H - cy,
          borderColor: BORDER,
          borderWidth: 0.9,
        })
      }
      const qy = top + (h - stubH) / 2
      drawQr(page, opts.qrPayload, x + (stubW - qr) / 2, qy, qr)
      T.para(page, ui.scanHint, x + 12, qy + qr + 8, S.small, hintW, 'center')
    }
    return top + h
  })

  // ── Ödeme ──
  if (live) {
    const status = depositOnly ? ui.depositPaidBadge : data.isPaid ? ui.paidBadge : data.isPendingCash ? ui.cashDueBadge : ui.pendingBadge
    const rows: { label: string; value: string; big?: boolean }[] = depositOnly
      ? [
          { label: ui.statusLabel, value: status },
          { label: ui.totalLabel, value: money(data.totalPrice) },
          { label: ui.paidDepositLabel, value: money(data.totalPrice - data.remainingAtDoor) },
          { label: data.isYachtDeposit ? ui.yachtRemainingLabel : ui.remainingCashLabel, value: money(data.remainingAtDoor), big: true },
        ]
      : [
          { label: ui.statusLabel, value: status },
          { label: ui.totalLabel, value: money(data.totalPrice), big: true },
        ]
    sections.push((page, top) => {
      let y = heading(page, ui.paymentTitle, top) + 4
      rows.forEach((r, i) => {
        const vs: TStyle = r.big ? S.big : S.strong
        if (page) {
          T.draw(page, r.label, COL_X, y + 7, r.big ? { ...S.strong, lh: 18 } : { ...S.body, lh: 15 })
          T.draw(page, r.value, COL_X + COL_W - T.width(r.value, vs), y + 7, vs)
        }
        y += 7 + vs.lh! + 7
        if (page && i < rows.length - 1) hline(page, COL_X, y, COL_W)
      })
      return depositOnly ? text(page, data.isYachtDeposit ? ui.yachtRemainingNote : ui.remainingCashNote, COL_X, y, S.small) : y - 7
    })
  }

  // ── Toplanma noktası ──
  if (onBoard) {
    sections.push((page, top) => {
      let y = heading(page, ui.whereTitle, top) + 8
      y = text(page, data.meetingPoint || '—', COL_X, y, { ...S.strong, size: 12, lh: 17 })
      y += 12
      const w = COL_W / 3
      const times = [
        [ui.boardingStartLabel, data.boardingStartTime],
        [ui.latestBoardingLabel, data.latestBoardingTime],
        [ui.departureTimeLabel, data.time],
      ]
      times.forEach(([label, value], i) => {
        if (!page) return
        const x = COL_X + i * w + (i ? 16 : 0)
        if (i) vline(page, COL_X + i * w, y, 33)
        T.draw(page, label ?? '', x, y, S.small)
        T.draw(page, value ?? '—', x, y + 14, S.value)
      })
      y += 33
      if (map) {
        y += 14
        if (page) coverImage(page, map, COL_X, y, COL_W, mapH, R)
        if (page && data.mapLink) addLink(page, COL_X, y, COL_W, mapH, data.mapLink)
        y += mapH
      }
      if (data.mapLink) {
        const ls: TStyle = { w: 'bold', size: 10.5, color: PRIMARY, lh: 15 }
        y += 9
        if (page) {
          T.draw(page, ui.viewOnMap, COL_X, y, ls)
          addLink(page, COL_X, y, T.width(ui.viewOnMap, ls), 15, data.mapLink)
        }
        y += 15
      }
      return y
    })

    // ── Tura gelmeden önce ──
    const features: [IconName, string, string][] = [
      ['backpack', ui.whatToBringTitle, ui.whatToBringText],
      ['utensils', ui.foodDrinkTitle, ui.foodDrinkPolicyText],
      ['lifeBuoy', ui.equipmentTitle, ui.equipmentProvidedText],
    ]
    sections.push((page, top) => {
      let y = heading(page, ui.beforeTitle, top)
      features.forEach(([name, label, body], i) => {
        y += 11
        if (page) icon(page, name, COL_X, y + 1, 17)
        y = text(page, label, COL_X + 31, y, S.strong, COL_W - 31)
        y = text(page, body, COL_X + 31, y + 1, { ...S.body, size: 10, lh: 15 }, COL_W - 31)
      })
      return y
    })
  }

  // ── Misafirler ──
  if (live && data.guests.length > 0) {
    sections.push((page, top) => {
      let y = heading(page, ui.guestListTitle, top) + 4
      data.guests.forEach((g, i) => {
        if (page) {
          T.draw(page, g.name, COL_X, y + 6, S.strong)
          if (g.mealLabel) T.draw(page, g.mealLabel, COL_X + COL_W - T.width(g.mealLabel, S.small), y + 7, S.small)
        }
        y += 6 + 15 + 6
        if (page && i < data.guests.length - 1) hline(page, COL_X, y, COL_W)
      })
      if (!data.mealCounts.length) return y - 6
      return text(page, `${ui.mealLabel}: ${data.mealCounts.map((m) => `${m.label} × ${m.count}`).join(', ')}`, COL_X, y, S.small)
    })
  }

  // ── Yardım ──
  sections.push((page, top) => {
    const y = text(page, ui.helpText, COL_X, heading(page, ui.needHelpTitle, top) + 4, { ...S.body, size: 10 }) + 9
    const items: [IconName, string, string | null][] = [
      ['phone', data.supportPhone, `tel:${data.supportPhone.replace(/[^\d+]/g, '')}`],
      ['message', 'WhatsApp', data.whatsappHref],
      ['mail', data.supportEmail, `mailto:${data.supportEmail}`],
    ]
    let x = COL_X
    for (const [name, label, href] of items) {
      if (!href) continue
      const w = 21 + T.width(label, S.strong)
      if (page) {
        icon(page, name, x, y + 1, 13)
        T.draw(page, label, x + 21, y, S.strong)
        addLink(page, x, y, w, 15, href)
      }
      x += w + 24
    }
    return y + 15
  })

  // ── Sayfalar ──
  const pages: PDFPage[] = []
  const newPage = (): { page: PDFPage; y: number } => {
    const page = doc.addPage([PAGE_W, PAGE_H])
    pages.push(page)
    const logoH = 27
    if (logo) page.drawImage(logo, { x: COL_X, y: PAGE_H - TOP - logoH, width: (logo.width / logo.height) * logoH, height: logoH })
    const right = pages.length === 1 ? siteHost : data.reference
    if (right) T.draw(page, right, COL_X + COL_W - T.width(right, S.small), TOP + (logoH - 13) / 2, S.small)
    return { page, y: TOP + logoH + 22 }
  }

  let { page, y } = newPage()
  sections.forEach((section, i) => {
    // İlk iki parça (başlık ve biniş kartı) bir bütün; sonrakilerin üstünde ince çizgi var.
    const lined = i > 1
    const before = i === 0 ? 0 : lined ? 16 : 18
    const h = section(null, 0)
    if (y + before + (lined ? 15 : 0) + h > PAGE_H - BOTTOM && i > 0) {
      ;({ page, y } = newPage())
    } else {
      y += before
      if (lined) {
        hline(page, COL_X, y, COL_W)
        y += 15
      }
    }
    y = section(page, y)
  })

  // Alt bilgi: site + sayfa numarası
  pages.forEach((p, i) => {
    const txt = [siteHost, pages.length > 1 ? `${i + 1}/${pages.length}` : ''].filter(Boolean).join('  ·  ')
    if (!txt) return
    const fs: TStyle = { w: 'regular', size: 8, color: MUTED, lh: 12 }
    const w = T.width(txt, fs)
    T.draw(p, txt, (PAGE_W - w) / 2, PAGE_H - 30, fs)
    if (siteUrl) addLink(p, (PAGE_W - w) / 2, PAGE_H - 30, T.width(siteHost, fs), 12, siteUrl)
  })

  return doc.save()
}
