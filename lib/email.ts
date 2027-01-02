import { Resend } from 'resend'
import QRCode from 'qrcode'
import { buildGoogleCalendarUrl } from '@/lib/calendar'
import { timeMinutesBefore } from '@/lib/boardingTime'
import { getBaseUrl, getSiteName } from '@/lib/seo'
import { FULL_ADDRESS_LINE } from '@/lib/seo/travelAgencyStructuredData'
import {
  manageBookingUrl,
  manageBookingUrlForLocale,
  voucherPdfUrl,
  getEmailBaseUrl,
  customerTicketViewUrl,
  paymentLinkUrlForLocale,
} from '@/lib/siteUrls'
import type { SiteLocale } from '@/lib/i18n/config'
import {
  normalizeBookingFlowLocale,
  bookingEmailPremiumStrings,
  formatParticipantCountsLine,
  paymentLinkPageCopy,
} from '@/lib/i18n/bookingFlowLocale'
import { supabase } from '@/lib/supabase'
import type { SupabaseBookingRow } from '@/lib/bookingsSupabase'
import { client } from '@/lib/sanity'
import { tourImageAndPickupQuery } from '@/lib/queries'
import { mapImageUrlFromEmbed } from '@/lib/staticMap'
import { fetchTourHeroImageUrl } from '@/lib/tourPhoto'
import { additionalTravelerLabels, normalizeAdditionalTravelersFromStorage } from '@/lib/bookingAdditionalTravelers'
import { computeDepositAmounts, type TourDepositConfig } from '@/lib/bookingDepositAmount'
import { getDailyManifestReport, type DailyManifestTrip } from '@/lib/reports/dailyManifest'
import {
  emailBox,
  emailButton,
  emailFeatures,
  emailHeading,
  emailIntro,
  emailLink,
  emailMoney,
  emailNote,
  emailPair,
  emailPhoto,
  emailRows,
  emailSmall,
  emailTicket,
  esc,
  gap,
  renderEmail,
  supportContact,
  type EmailRow,
} from '@/lib/emailLayout'
import { INVOICE_FOLLOWS } from '@/lib/parasut/invoiceEmail'
import { buildPaymentLinkEmail } from '@/lib/paymentLinks/emailTemplate'
import { buildPaymentLinkMessage, stripMessageMarkup } from '@/lib/paymentLinks/message'

const DEFAULT_FROM = (() => {
  const n = process.env.NEXT_PUBLIC_SITE_NAME || 'Çeşme Poseidon Booking'
  return `${n} <noreply@cesmetekneturu.net>`
})()

/** @deprecated QR e-postadan kaldırıldı. */
export type QrEmbedMethod = 'base64' | 'cid'

export interface BookingEmailPayload {
  bookingId: string
  tourTitle: string
  date: string
  time?: string
  className: string
  /** First Class localar (L1–L10). Eski tek loca için firstClassLoca da kullanılabilir. */
  firstClassLocas?: string[]
  firstClassLoca?: string
  counts: { adult: number; child: number; infant: number }
  totalPrice: number
  currency: string
  customer: {
    firstName: string
    lastName: string
    email: string
    phone: string
    note?: string
  }
  /** Opsiyonel: tur kapak görseli URL (e-posta şablonunda kullanılır). */
  tourImageUrl?: string
  /** Opsiyonel: rezervasyon sayfası URL (CTA butonu). Yoksa # kullanılır. */
  bookingUrl?: string
  /** Opsiyonel: dil (örn. Turkish). */
  language?: string
  /** Opsiyonel: toplanma / pickup bilgisi. */
  pickup?: string
  /** Tur mealMenu ile seçilen yemek tercihi. */
  mealPreference?: { key: string; label: string; counts?: Array<{ key: string; label: string; count: number }> }
  /** Ana müşteri dışındaki yolcular (web rezervasyonunda girilen ad-soyad). */
  additionalTravelers?: Array<{ firstName: string; lastName: string; mealPreference?: { key: string; label: string } }>
  /** Opsiyonel: etkinlik süresi (saat). Google Calendar linki için; yoksa 2. */
  durationHours?: number
  /** Opsiyonel: IANA timezone (örn. Europe/Istanbul). Yoksa Europe/Istanbul. */
  timeZone?: string
  /** Opsiyonel: ödenen tutar (PDF bilette "Ödenen Tutar" satırı için). */
  paidNow?: number
  /** E-posta içindeki buton linkleri için site base URL (örn. https://siteniz.com). Boşsa env kullanılır. */
  siteBaseUrl?: string
  /** Güvenli bilet/voucher linkleri için erişim tokenı. Yeni rezervasyonlarda mutlaka gönderin. */
  accessToken?: string
  /** Durum bilgisi — PDF’te ödenen tutar gösterimi için (satır yolu başarısız olursa). */
  status?: string
  /** Müşteri arayüz dili (tr/en/de) — e-posta metinleri ve bilet URL’leri. */
  siteLocale?: SiteLocale
  /** Opsiyonel: Sanity tur _id — kapora hesabı için. */
  tourId?: string
  /** Opsiyonel: toplanma noktası harita linki (Sanity whereSection.locationMapLink). */
  mapLink?: string
  /** Opsiyonel: toplanma noktası statik harita görseli (whereSection.mapEmbedUrl'den türetilir). */
  mapImageUrl?: string
  /** Resmi fatura ayrı e-postayla gidecekse ödeme bölümüne not düşülür. */
  invoiceFollows?: boolean
  /** Opsiyonel: e-postaya CID ile eklenmiş QR görselinin content-id'si (varsa biniş kartında gösterilir). */
  qrCid?: string
}

function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY?.trim()
  if (!key) return null
  return new Resend(key)
}

function getFrom(): string {
  return process.env.EMAIL_FROM?.trim() || DEFAULT_FROM
}

/** Müşteriye tekil e-posta (misafir yorumu daveti gibi akışlar için). */
export async function sendCustomerEmail(options: {
  to: string
  subject: string
  html: string
  text?: string
  attachments?: { filename: string; content: Buffer }[]
  /** Aynı anahtarla ikinci istek e-postayı yeniden göndermez (Resend, 24 saat). */
  idempotencyKey?: string
  logContext?: string
}): Promise<{ ok: true; id: string | null } | { ok: false; error: string }> {
  const resend = getResend()
  if (!resend) return { ok: false, error: 'RESEND_API_KEY tanımlı değil' }
  const { data, error } = await resend.emails.send(
    {
      from: getFrom(),
      to: [options.to],
      subject: options.subject,
      html: options.html,
      ...(options.text ? { text: options.text } : {}),
      ...(options.attachments?.length ? { attachments: options.attachments } : {}),
    },
    options.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : undefined
  )
  // Aynı anahtarlı ilk istek kabul edilmiş demektir: e-posta zaten gitti.
  if (error?.name === 'invalid_idempotent_request') return { ok: true, id: null }
  if (error) {
    console.error('[email] gönderilemedi:', options.logContext ?? '', error)
    return { ok: false, error: error.message || 'E-posta gönderilemedi' }
  }
  return { ok: true, id: data?.id ?? null }
}

/**
 * Çok sayıda müşteriye tek istekte e-posta (Resend toplu gönderim, istek başına en çok 100).
 * Dönüş, girdiyle aynı sırada her e-postanın sonucu.
 */
export async function sendCustomerEmailBatch(
  emails: { to: string; subject: string; html: string; text?: string }[]
): Promise<({ ok: true } | { ok: false; error: string })[]> {
  const resend = getResend()
  if (!resend) return emails.map(() => ({ ok: false as const, error: 'RESEND_API_KEY tanımlı değil' }))
  const from = getFrom()
  const out: ({ ok: true } | { ok: false; error: string })[] = []
  for (let i = 0; i < emails.length; i += 100) {
    const chunk = emails.slice(i, i + 100)
    const { error } = await resend.batch.send(
      chunk.map((e) => ({ from, to: [e.to], subject: e.subject, html: e.html, ...(e.text ? { text: e.text } : {}) }))
    )
    if (error) {
      console.error('[email] toplu gönderim başarısız:', error)
      for (let j = 0; j < chunk.length; j++) out.push({ ok: false, error: error.message || 'E-posta gönderilemedi' })
    } else {
      for (let j = 0; j < chunk.length; j++) out.push({ ok: true })
    }
  }
  return out
}

/** Yönetici bildirim adreslerine (ADMIN_EMAIL…) kısa bildirim. Dönüş: ulaşan alıcı sayısı. */
export async function sendAdminNotificationEmail(options: { subject: string; html: string; logContext?: string }): Promise<number> {
  const resend = getResend()
  if (!resend) return 0
  return sendToAdminRecipients(resend, { from: getFrom(), ...options })
}

/** Rezervasyon ve form bildirimleri — ADMIN_EMAIL + ADMIN_EMAIL_2… veya virgüllü liste. */
const ADMIN_EMAIL_ENV_KEYS = [
  'ADMIN_EMAIL',
  'ADMIN_EMAIL_2',
  'ADMIN_EMAIL_3',
  'ADMIN_EMAIL_4',
  'ADMIN_NOTIFICATION_EMAILS',
] as const

function getAdminNotificationEmails(): string[] {
  const seen = new Set<string>()
  const out: string[] = []

  const addRaw = (raw: string | undefined) => {
    if (!raw?.trim()) return
    for (const part of raw.split(',')) {
      const email = part.trim()
      if (!email || !email.includes('@')) continue
      const key = email.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      out.push(email)
    }
  }

  for (const envKey of ADMIN_EMAIL_ENV_KEYS) {
    addRaw(process.env[envKey])
  }

  return out
}

type ResendAttachment = { filename: string; content: Buffer; contentId?: string }

async function sendToAdminRecipients(
  resend: Resend,
  options: {
    from: string
    subject: string
    html: string
    replyTo?: string
    attachments?: ResendAttachment[]
    logContext?: string
  }
): Promise<number> {
  /* Dönüş: başarıyla gönderilen alıcı sayısı. Çağıranların çoğu sonucu
     yok sayıyor (bildirim ikincil); iletişim formu ise 0 dönerse hata
     veriyor — aksi halde ziyaretçi "mesajınız alındı" görüp mesaj
     hiçbir admine ulaşmıyordu. */
  const recipients = getAdminNotificationEmails()
  if (recipients.length === 0) {
    console.warn(
      '[email] Admin bildirimi gönderilmedi: ADMIN_EMAIL veya ADMIN_EMAIL_2 tanımlı değil.',
      options.logContext ?? ''
    )
    return 0
  }

  let delivered = 0
  for (const to of recipients) {
    const { error } = await resend.emails.send({
      from: options.from,
      to: [to],
      subject: options.subject,
      html: options.html,
      ...(options.replyTo ? { replyTo: options.replyTo } : {}),
      ...(options.attachments?.length ? { attachments: options.attachments } : {}),
    })
    if (error) {
      console.error('[email] Admin e-postası gönderilemedi:', to, options.logContext ?? '', error)
    } else {
      delivered += 1
      console.info('[email] Admin bildirimi gönderildi:', to, options.logContext ?? '')
    }
  }
  return delivered
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    if (Number.isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return dateStr
  }
}

function formatEmailBookingDate(dateStr: string, loc: SiteLocale): string {
  try {
    const raw = /^\d{4}-\d{2}-\d{2}/.test(dateStr) ? dateStr.slice(0, 10) : dateStr
    const d = new Date(raw)
    if (Number.isNaN(d.getTime())) return dateStr
    const tag = loc === 'en' ? 'en-GB' : loc === 'de' ? 'de-DE' : 'tr-TR'
    return d.toLocaleDateString(tag, { day: '2-digit', month: 'long', year: 'numeric' })
  } catch {
    return dateStr
  }
}

function guestFallbackLabel(loc: SiteLocale, index: number): string {
  if (loc === 'en') return `Guest ${index + 2}`
  if (loc === 'de') return `Gast ${index + 2}`
  return `Yolcu ${index + 2}`
}

/** Sınıf + First Class loca metni (tek veya çoklu). */
function classDisplay(p: BookingEmailPayload, loc: SiteLocale): string {
  const t = bookingEmailPremiumStrings(loc)
  const locas = (p.firstClassLocas?.length ? p.firstClassLocas : p.firstClassLoca ? [p.firstClassLoca] : []).join(
    ', '
  )
  return locas ? `${p.className?.trim() || '—'} · ${t.locaPrefix} ${locas}` : (p.className?.trim() || '—')
}

/** E-postada gösterilecek kısa rezervasyon kodu — UUID'nin ilk (tire öncesi) bölümü. */
function shortReservationCode(bookingId: string): string {
  const t = bookingId.trim()
  return (t.split('-')[0] || t).toUpperCase()
}

function mealCountsLine(
  counts: Array<{ key: string; label: string; count: number }> | undefined
): string {
  if (!counts || counts.length === 0) return ''
  const normalized = counts.filter((x) => x && x.count > 0 && x.label?.trim())
  if (normalized.length === 0) return ''
  return normalized.map((x) => `${x.label.trim()} (${x.count})`).join(' · ')
}

function resolveEmailPaymentAmounts(
  p: BookingEmailPayload,
  options?: { isPaid?: boolean }
): { paidNow: number; remainingAmount: number } {
  if (p.paidNow != null && p.paidNow >= 0) {
    return { paidNow: p.paidNow, remainingAmount: Math.max(0, p.totalPrice - p.paidNow) }
  }
  if (options?.isPaid !== false) {
    return { paidNow: p.totalPrice, remainingAmount: 0 }
  }
  return { paidNow: 0, remainingAmount: p.totalPrice }
}

async function enrichPayloadWithDepositAmounts(
  payload: BookingEmailPayload,
  tourId?: string
): Promise<BookingEmailPayload> {
  if (payload.paidNow != null && payload.paidNow >= 0) return payload
  const tid = (tourId ?? payload.tourId)?.trim()
  if (!tid || payload.totalPrice <= 0) {
    return { ...payload, paidNow: payload.totalPrice }
  }
  try {
    const tourMeta = await client.fetch<{ deposit?: TourDepositConfig } | null>(tourImageAndPickupQuery, {
      tourId: tid,
    })
    const { paidNow } = computeDepositAmounts(payload.totalPrice, tourMeta?.deposit)
    return { ...payload, paidNow, tourId: tid }
  } catch {
    return { ...payload, paidNow: payload.totalPrice }
  }
}

/** Toplanma noktası harita linki + statik harita görselini Sanity'den getirir (whereSection). */
async function fetchTourMapInfo(
  tourId?: string
): Promise<{ mapLink?: string; mapImageUrl?: string }> {
  const tid = tourId?.trim()
  if (!tid) return {}
  try {
    const row = await client.fetch<{ mapLink?: string | null; mapEmbedUrl?: string | null } | null>(
      `*[_type == "tour" && (_id == $id || slug.current == $id)][0]{ "mapLink": whereSection.locationMapLink, "mapEmbedUrl": whereSection.mapEmbedUrl }`,
      { id: tid }
    )
    return {
      mapLink: row?.mapLink?.trim() || undefined,
      mapImageUrl: mapImageUrlFromEmbed(row?.mapEmbedUrl, { width: 552, height: 240, zoom: 16, pin: true }, row?.mapLink),
    }
  } catch {
    return {}
  }
}

/** Biniş kartı QR görselini PNG buffer olarak üretir (e-postaya CID ile eklenir). */
async function generateQrPngBuffer(url: string): Promise<Buffer | null> {
  try {
    const buf = await QRCode.toBuffer(url, {
      type: 'png',
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    })
    return Buffer.isBuffer(buf) ? buf : Buffer.from(buf)
  } catch {
    return null
  }
}

/** Müşteri metinleri tr/en/de; Rusça müşteriye (çevirisi olmayan bu e-postalarda) Türkçe gider. */
function stringLocale(loc: SiteLocale): SiteLocale {
  return loc === 'en' || loc === 'de' ? loc : 'tr'
}

const whenLine = (date: string, time?: string | null) => `${date}${time ? ` · ${time}` : ''}`
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

/** Diğer yolcular: her satırda bir kişi ("2. Yetişkin: Ad Soyad · Balık"). */
function otherTravelersText(p: BookingEmailPayload, loc: SiteLocale): string {
  const labels = additionalTravelerLabels(p.counts, loc)
  return (p.additionalTravelers ?? [])
    .filter((g) => g.firstName?.trim() || g.lastName?.trim())
    .map((g, i) => {
      const meal = g.mealPreference?.label?.trim() ? ` (${g.mealPreference.label.trim()})` : ''
      return `${labels[i] ?? guestFallbackLabel(loc, i)}: ${`${g.firstName} ${g.lastName}`.trim()}${meal}`
    })
    .join('\n')
}

/** Yönetici e-postalarındaki müşteri satırları; telefon ve e-posta tıklanabilir. */
function customerRows(c: { firstName: string; lastName: string; email?: string | null; phone?: string | null }): EmailRow[] {
  const phone = c.phone?.trim() ?? ''
  const email = c.email?.trim() ?? ''
  return [
    { icon: 'user', label: 'Ad soyad', value: `${c.firstName} ${c.lastName}`.trim() || '—' },
    { icon: 'phone', label: 'Telefon', value: phone || '—', ...(phone ? { href: telHref(phone) } : {}) },
    { icon: 'mail', label: 'E-posta', value: email || '—', ...(email ? { href: `mailto:${email}` } : {}) },
  ]
}

function buildCustomerEmailHtml(p: BookingEmailPayload): string {
  return buildBookingEmailHtml(p, { isPaid: false })
}

type AdminEmailVariant = 'new' | 'paid' | 'manual'

function buildAdminBookingHtml(p: BookingEmailPayload, variant: AdminEmailVariant): string {
  const meta = {
    new: { title: 'Yeni rezervasyon', text: 'Yeni bir rezervasyon oluşturuldu.' },
    paid: { title: 'Rezervasyon ödendi', text: 'Bir rezervasyonun ödemesi alındı.' },
    manual: { title: 'Manuel rezervasyon', text: 'Panelden manuel olarak kaydedildi.' },
  }[variant]
  const date = formatDate(p.date)
  const { paidNow, remainingAmount } = resolveEmailPaymentAmounts(p, { isPaid: variant !== 'new' })

  return renderEmail({
    locale: 'tr',
    audience: 'admin',
    title: meta.title,
    preheader: `${p.tourTitle} · ${whenLine(date, p.time)}`,
    sections: [
      emailIntro({ title: meta.title, text: meta.text }) +
        gap(24) +
        emailPair({ label: 'Tarih', value: date }, p.time ? { label: 'Kalkış', value: p.time } : undefined),
      emailHeading('Rezervasyon') +
        emailRows([
          { icon: 'boat', label: 'Tur', value: p.tourTitle },
          { icon: 'users', label: 'Misafirler', value: formatParticipantCountsLine(p.counts, 'tr') },
          { icon: 'class', label: 'Sınıf', value: classDisplay(p, 'tr') },
          { icon: 'food', label: 'Yemek tercihi', value: p.mealPreference?.label ?? '' },
          { icon: 'food', label: 'Yemek dağılımı', value: mealCountsLine(p.mealPreference?.counts) },
          { icon: 'users', label: 'Diğer yolcular', value: otherTravelersText(p, 'tr') },
          { icon: 'pin', label: 'Toplanma noktası', value: p.pickup ?? '' },
          { icon: 'hash', label: 'Rezervasyon no', value: p.bookingId },
        ]),
      emailHeading('Müşteri') +
        emailRows(customerRows(p.customer)) +
        (p.customer.note?.trim() ? gap(24) + emailNote('Müşteri notu', p.customer.note) : ''),
      emailHeading('Ödeme') +
        emailRows([
          { icon: 'card', label: 'Ödenen (kapora)', value: emailMoney(paidNow, p.currency) },
          remainingAmount > 0 && { icon: 'receipt', label: 'Kalan (kapıda nakit)', value: emailMoney(remainingAmount, p.currency) },
          { icon: 'wallet', label: 'Toplam', value: emailMoney(p.totalPrice, p.currency), strong: true },
        ]),
    ],
  })
}

function buildAdminEmailHtml(p: BookingEmailPayload): string {
  return buildAdminBookingHtml(p, 'new')
}

/**
 * Manuel rezervasyon oluşturulduğunda tüm admin adreslerine bildirim gönderir.
 * RESEND_API_KEY yoksa sessizce atlar.
 */
export async function sendManualBookingAdminNotification(
  payload: BookingEmailPayload
): Promise<void> {
  const resend = getResend()
  if (!resend) return
  const from = getFrom()
  const enriched = await enrichPayloadWithDepositAmounts(payload, payload.tourId)
  await sendToAdminRecipients(resend, {
    from,
    subject: `Manuel rezervasyon: ${enriched.tourTitle} – ${enriched.date}`,
    html: buildAdminBookingHtml(enriched, 'manual'),
    logContext: enriched.bookingId,
  })
}

const CLASS_ROW_LABEL: Record<'eco' | 'premium' | 'first', string> = {
  eco: 'Eco',
  premium: 'Premium',
  first: 'First Class',
}

function buildDailyManifestTripHtml(trip: DailyManifestTrip): string {
  const occupancyPct = trip.totalCapacity > 0 ? Math.round((trip.totalBooked / trip.totalCapacity) * 100) : 0
  const classes = (['eco', 'premium', 'first'] as const).filter((k) => trip.byClass[k].capacity > 0 || trip.byClass[k].booked > 0)

  const bookings = trip.bookings.map((b) => {
    const line = (label: string, value: string) => (value ? `<br><strong>${label}:</strong> ${esc(value)}` : '')
    return emailRows([{ label: `#${b.reference}`, value: `${b.className} · ${b.guestCount} kişi` }]) +
      gap(6) +
      emailSmall(
        `<span style="font-size:15px;color:#131719;">${b.passengers
          .map((p) => `${esc(p.name)}${p.mealLabel ? ` <span style="color:#6b7280;">(${esc(p.mealLabel)})</span>` : ''}`)
          .join(', ')}</span>${line('Ekstra', b.extras.map((e) => `${e.title} × ${e.quantity}`).join(', '))}${line('Not', b.customerNote ?? '')}`
      )
  })

  return (
    emailHeading(trip.tourTitle) +
    emailPair(
      { label: 'Kalkış', value: trip.time || 'Saat belirtilmemiş' },
      { label: 'Doluluk', value: `${trip.totalBooked} / ${trip.totalCapacity}`, sub: `%${occupancyPct}` }
    ) +
    gap(22) +
    emailRows(classes.map((k) => ({ icon: 'class', label: CLASS_ROW_LABEL[k], value: `${trip.byClass[k].booked} / ${trip.byClass[k].capacity}` }))) +
    (bookings.length ? gap(24) + emailBox(bookings.join(gap(22)), '20px 22px') : '')
  )
}

/**
 * Her sabah (cron ile) o günün tüm seferlerini — sınıf bazlı doluluk, yolcu listesi,
 * yemek tercihleri, özel istek ve ekstralarla birlikte — adminlere e-posta olarak gönderir.
 * O gün hiç aktif rezervasyon yoksa e-posta gönderilmez.
 */
export async function sendDailyAdminManifestEmail(dateStr: string): Promise<{ sent: boolean; tripCount: number }> {
  const report = await getDailyManifestReport(dateStr)
  if (report.trips.length === 0) return { sent: false, tripCount: 0 }

  const resend = getResend()
  if (!resend) {
    console.warn('[email] Günlük yolcu listesi gönderilmedi: RESEND_API_KEY tanımlı değil.')
    return { sent: false, tripCount: report.trips.length }
  }

  const dateFormatted = formatDate(dateStr)
  const totalGuests = report.trips.reduce((s, t) => s + t.totalBooked, 0)
  const summary = `${dateFormatted} · ${report.trips.length} sefer · ${totalGuests} yolcu`

  const html = renderEmail({
    locale: 'tr',
    audience: 'admin',
    title: 'Günlük yolcu listesi',
    preheader: summary,
    sections: [emailIntro({ title: 'Günlük yolcu listesi', text: summary }), ...report.trips.map(buildDailyManifestTripHtml)],
    footNote: 'Bu e-posta her sabah otomatik olarak gönderilir.',
  })

  await sendToAdminRecipients(resend, {
    from: getFrom(),
    subject: `Günlük Yolcu Listesi – ${dateFormatted} (${report.trips.length} sefer, ${totalGuests} yolcu)`,
    html,
    logContext: dateStr,
  })

  return { sent: true, tripCount: report.trips.length }
}

export interface PaymentLinkEmailPayload {
  bookingId: string
  accessToken: string
  tourTitle: string
  date: string
  time?: string | null
  amountDue: number
  /** Rezervasyonun toplamı; verilmezse tahsil edilecek tutar toplam sayılır. */
  totalPrice?: number
  currency: string
  className?: string | null
  firstClassLocas?: string[] | null
  counts?: { adult: number; child: number; infant: number } | null
  /** Sanity tur _id — e-postanın üstündeki tur görseli için. */
  tourId?: string | null
  customer: { firstName: string; lastName: string; email: string }
  siteLocale?: SiteLocale
}

export { fetchTourHeroImageUrl }

/**
 * Ödemesi tamamlanmamış (pending) veya elle oluşturulmuş bir rezervasyona ödeme linki gönderir.
 * Müşteri linke tıklayıp ödemeyi tamamladığında mevcut NestPay callback akışı rezervasyonu
 * otomatik olarak "ödendi" yapar (bkz. /api/payment/callback) — burada ek bir onay adımı gerekmez.
 * Şablon: lib/paymentLinks/emailTemplate.ts
 */
export async function sendPaymentLinkEmail(
  payload: PaymentLinkEmailPayload
): Promise<{ ok: boolean; url: string; error?: string }> {
  const loc = normalizeBookingFlowLocale(payload.siteLocale)
  const url = paymentLinkUrlForLocale(payload.bookingId, payload.accessToken, loc)
  const totalPrice =
    payload.totalPrice != null && Number.isFinite(payload.totalPrice) && payload.totalPrice >= payload.amountDue
      ? payload.totalPrice
      : payload.amountDue
  const counts = payload.counts ?? null
  const hasGuests = !!counts && counts.adult + counts.child + counts.infant > 0

  const resend = getResend()
  if (!resend) return { ok: false, url, error: 'RESEND_API_KEY tanımlı değil' }

  const heroImageUrl = await fetchTourHeroImageUrl(payload.tourId)
  const { subject, html } = buildPaymentLinkEmail({
    locale: loc,
    url,
    firstName: payload.customer.firstName ?? '',
    tourTitle: payload.tourTitle,
    date: payload.date,
    time: payload.time,
    className: payload.className,
    locas: payload.firstClassLocas,
    guestsLine: hasGuests ? paymentLinkPageCopy(loc).guestsLine(counts) : null,
    totalPrice,
    amountDue: payload.amountDue,
    currency: payload.currency,
    heroImageUrl,
  })
  // Düz metin sürümü: resim açmayan istemciler ve spam filtreleri için.
  const text = stripMessageMarkup(
    buildPaymentLinkMessage({
      locale: loc,
      firstName: payload.customer.firstName ?? '',
      tourTitle: payload.tourTitle,
      date: payload.date,
      time: payload.time,
      className: payload.className,
      counts: hasGuests ? counts : null,
      url,
      amountDue: payload.amountDue,
      totalPrice,
      currency: payload.currency,
      contactPhone: supportContact().phone,
    })
  )

  const { error } = await resend.emails.send({
    from: getFrom(),
    to: [payload.customer.email],
    subject,
    html,
    text,
  })
  if (error) {
    console.error('[email] Ödeme linki e-postası gönderilemedi:', payload.bookingId, error)
    return { ok: false, url, error: 'E-posta gönderilemedi' }
  }
  return { ok: true, url }
}

export interface BookingUpdatedEmailPayload {
  bookingId: string
  tourTitle: string
  date: string
  time?: string | null
  customer: { firstName: string; lastName: string; email: string }
  /** Neyin değiştiğine dair kısa, okunabilir özet — örn. "Tarih: 17 Eylül 2026 → 20 Eylül 2026". */
  changeSummary: string
  siteLocale?: SiteLocale
  accessToken?: string
}

function bookingUpdatedHeadline(loc: SiteLocale): string {
  if (loc === 'en') return 'Your booking has been updated'
  if (loc === 'de') return 'Ihre Buchung wurde aktualisiert'
  return 'Rezervasyonunuz güncellendi'
}

function bookingUpdatedWhatChangedLabel(loc: SiteLocale): string {
  if (loc === 'en') return 'What changed?'
  if (loc === 'de') return 'Was hat sich geändert?'
  return 'Ne değişti?'
}

/**
 * Rezervasyon güncellendiğinde (tarih değişikliği, misafir bilgisi düzenleme vb.)
 * hem müşteriye hem adminlere bilgilendirme e-postası gönderir.
 */
export async function sendBookingUpdatedEmails(payload: BookingUpdatedEmailPayload): Promise<void> {
  const resend = getResend()
  if (!resend) {
    console.warn('[email] Güncelleme e-postası gönderilmedi: RESEND_API_KEY tanımlı değil.')
    return
  }
  const from = getFrom()
  const loc = normalizeBookingFlowLocale(payload.siteLocale)
  const t = bookingEmailPremiumStrings(loc)
  const fullName = `${payload.customer.firstName} ${payload.customer.lastName}`.trim()
  const headline = bookingUpdatedHeadline(loc)
  const pair = (l: SiteLocale, labels: { date: string; departureLabel: string }) =>
    emailPair(
      { label: labels.date, value: formatEmailBookingDate(payload.date, l) },
      payload.time ? { label: labels.departureLabel, value: payload.time } : undefined
    )

  const customerHtml = renderEmail({
    locale: stringLocale(loc),
    title: headline,
    preheader: payload.changeSummary.replace(/\s*\n\s*/g, ' · '),
    sections: [
      emailIntro({
        icon: 'edit',
        title: headline,
        hello: t.greeting(payload.customer.firstName?.trim() || fullName || '—'),
        text: payload.tourTitle,
      }) +
        gap(24) +
        emailNote(bookingUpdatedWhatChangedLabel(loc), payload.changeSummary),
      pair(loc, t) +
        gap(24) +
        emailButton(t.viewTicketCta, customerTicketViewUrl(payload.bookingId, payload.accessToken, loc)) +
        gap(12) +
        emailButton(t.manageCta, manageBookingUrlForLocale(payload.bookingId, loc), 'secondary'),
    ],
  })

  const adminHtml = renderEmail({
    locale: 'tr',
    audience: 'admin',
    title: 'Rezervasyon güncellendi',
    preheader: `${payload.tourTitle} · ${fullName}`,
    sections: [
      emailIntro({ title: 'Rezervasyon güncellendi', text: payload.tourTitle }) +
        gap(24) +
        emailNote('Ne değişti?', payload.changeSummary),
      pair('tr', { date: 'Tarih', departureLabel: 'Kalkış' }),
      emailRows([
        { icon: 'user', label: 'Müşteri', value: fullName || '—' },
        { icon: 'mail', label: 'E-posta', value: payload.customer.email, href: `mailto:${payload.customer.email}` },
        { icon: 'hash', label: 'Rezervasyon no', value: payload.bookingId },
      ]),
    ],
  })

  const [customerResult] = await Promise.allSettled([
    resend.emails.send({
      from,
      to: [payload.customer.email],
      subject: `${headline} – ${payload.tourTitle}`,
      html: customerHtml,
    }),
  ])
  if (customerResult.status === 'fulfilled' && customerResult.value.error) {
    console.error('[email] Güncelleme müşteri e-postası gönderilemedi:', payload.bookingId, customerResult.value.error)
  } else if (customerResult.status === 'rejected') {
    console.error('[email] Güncelleme müşteri e-postası gönderilemedi:', payload.bookingId, customerResult.reason)
  }

  await sendToAdminRecipients(resend, {
    from,
    subject: `Rezervasyon güncellendi: ${payload.tourTitle} – ${payload.date}`,
    html: adminHtml,
    logContext: payload.bookingId,
  })
}

/**
 * Rezervasyon oluşturulduğunda müşteri ve (ADMIN_EMAIL ayarlıysa) admin(ler)e e-posta gönderir.
 * QR kod bookingUrl ile üretilir ve HTML'e base64 inline gömülür (Gmail/Outlook uyumlu).
 * RESEND_API_KEY yoksa sessizce atlar. Hata durumunda loglar, isteği başarısız yapmaz.
 */
export async function sendBookingEmails(
  payload: BookingEmailPayload,
  options?: { embedQr?: QrEmbedMethod }
): Promise<void> {
  const resend = getResend()
  if (!resend) {
    console.warn('[email] E-posta gönderilmedi: RESEND_API_KEY .env içinde tanımlı değil.')
    return
  }

  const from = getFrom()
  const baseUrl = getEmailBaseUrl().replace(/\/$/, '')
  const bookingUrl = payload.bookingUrl || `${baseUrl}/rezervasyon`
  const voucherUrlForPdf = payload.accessToken
    ? voucherPdfUrl(payload.bookingId, false, payload.accessToken)
    : voucherPdfUrl(payload.bookingId, false)

  const { data: bookingRow } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', payload.bookingId)
    .single()
  const row = bookingRow as SupabaseBookingRow | null
  const loc = normalizeBookingFlowLocale(payload.siteLocale ?? row?.ui_locale)
  const mergedPayload: BookingEmailPayload = { ...payload, siteLocale: loc }
  const subjT = bookingEmailPremiumStrings(loc)

  const attachments: Array<{ filename: string; content: Buffer; contentId?: string }> = []

  const tourId = typeof row?.tour_id === 'string' ? String(row.tour_id).trim() : mergedPayload.tourId
  const [{ mapLink, mapImageUrl }, heroImageUrl] = await Promise.all([fetchTourMapInfo(tourId), fetchTourHeroImageUrl(tourId)])
  let qrCid: string | undefined
  if (mergedPayload.accessToken?.trim()) {
    const qrBuffer = await generateQrPngBuffer(voucherUrlForPdf)
    if (qrBuffer) {
      qrCid = `qr-${mergedPayload.bookingId}`
      attachments.push({ filename: 'biniş-karti-qr.png', content: qrBuffer, contentId: qrCid })
    }
  }

  const customerHtml = buildCustomerEmailHtml({
    ...mergedPayload,
    tourImageUrl: heroImageUrl ?? mergedPayload.tourImageUrl,
    bookingUrl,
    mapLink,
    mapImageUrl,
    qrCid,
  })

  const { error: customerError } = await resend.emails.send({
    from,
    to: [mergedPayload.customer.email],
    subject: `${subjT.subjectReceived} – ${mergedPayload.tourTitle}`,
    html: customerHtml,
    ...(attachments.length > 0 && { attachments }),
  })
  if (customerError) {
    console.error('[email] Müşteri e-postası gönderilemedi:', mergedPayload.bookingId, customerError)
  }

  await sendToAdminRecipients(resend, {
    from,
    subject: `Yeni rezervasyon: ${mergedPayload.tourTitle} – ${mergedPayload.date}`,
    html: buildAdminEmailHtml(
      await enrichPayloadWithDepositAmounts(mergedPayload, tourId)
    ),
    logContext: mergedPayload.bookingId,
  })
}

/**
 * Rezervasyon e-postası (bilet): ödeme onaylandığında (isPaid) ve kapıda ödemeli
 * rezervasyon oluşturulduğunda (isPaid: false) müşteriye gider.
 */
function buildBookingEmailHtml(p: BookingEmailPayload, { isPaid }: { isPaid: boolean }): string {
  const loc = normalizeBookingFlowLocale(p.siteLocale)
  const t = bookingEmailPremiumStrings(loc)
  const title = isPaid ? t.successTitlePaid : t.successTitlePending
  const date = formatEmailBookingDate(p.date, loc)
  const photo = p.tourImageUrl?.trim()
  const map = p.mapImageUrl?.trim()
  const mapLink = p.mapLink?.trim()
  const fullName = `${p.customer.firstName} ${p.customer.lastName}`.trim()
  const { paidNow, remainingAmount } = resolveEmailPaymentAmounts(p, { isPaid })
  const money = (n: number) => emailMoney(n, p.currency, loc)
  const guestRows: EmailRow[] = [
    { icon: 'food', label: t.mealPref, value: p.mealPreference?.label ?? '' },
    { icon: 'food', label: t.mealDist, value: mealCountsLine(p.mealPreference?.counts) },
    { icon: 'users', label: t.otherTravelers, value: otherTravelersText(p, loc) },
  ]
  const mapImage = map ? emailPhoto(map, t.meetingPointTitle) : ''

  return renderEmail({
    locale: stringLocale(loc),
    title,
    preheader: `${p.tourTitle} · ${whenLine(date, p.time)}`,
    footNote: t.footerAuto,
    sections: [
      emailIntro({
        title,
        hello: t.greeting(p.customer.firstName?.trim() || fullName || '—'),
        text: t.introText(p.tourTitle.replace(/\s+/g, ' ').trim()),
        ...(photo ? {} : { icon: 'check' as const, iconTone: 'green' as const }),
      }) +
        (photo ? gap(24) + emailPhoto(photo, p.tourTitle) : '') +
        gap(24) +
        emailPair({ label: t.date, value: date }, p.time ? { label: t.departureLabel, value: p.time } : undefined),

      emailTicket({
        title: t.boardingPassTitle,
        code: `#${shortReservationCode(p.bookingId)}`,
        lines: [
          { label: t.reservationOwner, value: fullName },
          { label: t.guests, value: formatParticipantCountsLine(p.counts, loc) },
          { label: t.classLabel, value: classDisplay(p, loc) },
        ],
        ...(p.qrCid ? { qrSrc: `cid:${p.qrCid}`, hint: t.boardingPassHint } : {}),
      }) +
        gap(20) +
        emailButton(t.viewTicketCta, customerTicketViewUrl(p.bookingId, p.accessToken, loc)) +
        gap(12) +
        emailButton(t.manageCta, manageBookingUrlForLocale(p.bookingId, loc), 'secondary'),

      emailHeading(t.meetingPointTitle, stringLocale(loc)) +
        emailFeatures([{ icon: 'pin', text: p.pickup?.trim() || `Poseidon Tekne Turları – ${FULL_ADDRESS_LINE}` }]) +
        (mapImage ? gap(16) + (mapLink ? `<a href="${esc(mapLink)}" target="_blank">${mapImage}</a>` : mapImage) : '') +
        (mapLink ? gap(12) + emailLink(t.viewOnMap, mapLink) : ''),

      p.time &&
        emailHeading(t.boardingScheduleTitle, stringLocale(loc)) +
          emailRows([
            { icon: 'clock', label: t.boardingStarts, value: timeMinutesBefore(p.time, 30) ?? '' },
            { icon: 'clock', label: t.latestBoarding, value: timeMinutesBefore(p.time, 10) ?? '' },
            { icon: 'boat', label: t.departureLabel, value: p.time },
          ]),

      emailFeatures([
        { icon: 'bag', title: t.whatToBringTitle, text: t.whatToBringText },
        { icon: 'food', title: t.foodDrinkTitle, text: t.foodDrinkPolicyText },
      ]),

      guestRows.some((r) => r.value) && emailHeading(t.guests, stringLocale(loc)) + emailRows(guestRows),

      emailHeading(t.priceBreakdownTitle, stringLocale(loc)) +
        emailRows([
          paidNow > 0 && { icon: 'card', label: t.paidRow, value: money(paidNow) },
          remainingAmount > 0 && { icon: 'receipt', label: t.remainingRow, value: money(remainingAmount) },
          { icon: 'wallet', label: t.totalRow, value: money(p.totalPrice), strong: true },
        ]) +
        (remainingAmount > 0 ? gap(18) + emailSmall(esc(t.bulletCashRemaining)) : '') +
        (p.invoiceFollows ? gap(remainingAmount > 0 ? 8 : 18) + emailSmall(esc(INVOICE_FOLLOWS[loc])) : ''),
    ],
  })
}

function buildCustomerPaidEmailHtml(p: BookingEmailPayload): string {
  return buildBookingEmailHtml(p, { isPaid: true })
}

function buildAdminPaidEmailHtml(p: BookingEmailPayload): string {
  return buildAdminBookingHtml(p, 'paid')
}

/**
 * Rezervasyon "ödendi" olarak işaretlendiğinde müşteri ve admin'e e-posta gönderir.
 * RESEND_API_KEY yoksa e-posta gönderilmez (konsola uyarı yazılır).
 */
export async function sendBookingPaidEmails(
  payload: BookingEmailPayload,
  options: { notifyAdmin?: boolean } = {}
): Promise<{ customerSent: boolean }> {
  const resend = getResend()
  if (!resend) {
    console.warn('[email] E-posta gönderilmedi: RESEND_API_KEY .env içinde tanımlı değil.')
    return { customerSent: false }
  }

  const from = getFrom()
  const baseUrl = getEmailBaseUrl().replace(/\/$/, '')
  const bookingUrl = payload.bookingUrl || `${baseUrl}/rezervasyon`
  const voucherUrlForPdf = payload.accessToken
    ? voucherPdfUrl(payload.bookingId, false, payload.accessToken)
    : voucherPdfUrl(payload.bookingId, false)

  const { data: bookingRow } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', payload.bookingId)
    .single()
  const row = bookingRow as SupabaseBookingRow | null
  const fromDb = normalizeAdditionalTravelersFromStorage(row?.additional_travelers)
  const additionalTravelersMerged =
    payload.additionalTravelers && payload.additionalTravelers.length > 0
      ? payload.additionalTravelers
      : fromDb.length > 0
        ? fromDb
        : undefined
  const mergedPayload: BookingEmailPayload = {
    ...payload,
    siteLocale: normalizeBookingFlowLocale(payload.siteLocale ?? row?.ui_locale),
    ...(additionalTravelersMerged?.length ? { additionalTravelers: additionalTravelersMerged } : {}),
    ...(payload.paidNow == null &&
    row?.paid_now != null &&
    !Number.isNaN(Number(row.paid_now)) && { paidNow: Number(row.paid_now) }),
  }
  const tourIdForDeposit =
    typeof row?.tour_id === 'string' ? String(row.tour_id).trim() : mergedPayload.tourId
  const enrichedPayload = await enrichPayloadWithDepositAmounts(mergedPayload, tourIdForDeposit)
  const loc = normalizeBookingFlowLocale(enrichedPayload.siteLocale)
  const subjT = bookingEmailPremiumStrings(loc)

  const attachments: Array<{ filename: string; content: Buffer; contentId?: string }> = []

  const [{ mapLink, mapImageUrl }, heroImageUrl] = await Promise.all([
    fetchTourMapInfo(tourIdForDeposit),
    fetchTourHeroImageUrl(tourIdForDeposit),
  ])
  let qrCid: string | undefined
  if (enrichedPayload.accessToken?.trim()) {
    const qrBuffer = await generateQrPngBuffer(voucherUrlForPdf)
    if (qrBuffer) {
      qrCid = `qr-${enrichedPayload.bookingId}`
      attachments.push({ filename: 'biniş-karti-qr.png', content: qrBuffer, contentId: qrCid })
    }
  }

  const customerHtml = buildCustomerPaidEmailHtml({
    ...enrichedPayload,
    tourImageUrl: heroImageUrl ?? enrichedPayload.tourImageUrl,
    bookingUrl,
    mapLink,
    mapImageUrl,
    qrCid,
  })

  // Ödeme linkiyle açılan kayıtta müşteri e-postası olmayabilir: müşteriye e-posta atlanır
  // (bileti ödeme sonrası ekranda görür), yönetici bildirimi yine gider.
  const customerEmail = enrichedPayload.customer.email?.trim()
  const customerError: unknown = customerEmail
    ? (
        await resend.emails.send({
          from,
          to: [customerEmail],
          subject: `${subjT.subjectPaid} – ${enrichedPayload.tourTitle}`,
          html: customerHtml,
          ...(attachments.length > 0 && { attachments }),
        })
      ).error
    : 'müşteri e-postası yok'
  if (customerError && customerEmail) {
    console.error('[email] Ödendi müşteri e-postası gönderilemedi:', enrichedPayload.bookingId, customerError)
  }

  // Biletçi satışlarında yöneticiye ayrıca e-posta gitmez (gün sonu raporunda görünür).
  if (options.notifyAdmin === false) return { customerSent: !customerError }

  await sendToAdminRecipients(resend, {
    from,
    subject: `Rezervasyon ödendi: ${enrichedPayload.tourTitle} – ${enrichedPayload.date}`,
    html: buildAdminPaidEmailHtml(enrichedPayload),
    logContext: enrichedPayload.bookingId,
  })
  return { customerSent: !customerError }
}

// ─── İptal e-postaları ────────────────────────────────────────────────────────

export type CancellationEmailOpts = {
  bookingId: string
  tourTitle: string
  date: string
  time?: string | null
  customer: { firstName: string; lastName: string; email: string; phone?: string | null }
  counts: { adult: number; child: number; infant: number }
  totalPrice: number
  currency: string
  /** 'customer' | 'admin' | admin e-posta adresi */
  cancelledBy?: string
  refundOk?: boolean
  refundStatus?: string | null
  refundAmount?: number | null
  refundErrMsg?: string | null
  siteLocale?: SiteLocale
}

/** Sayısal misafir dökümü (X Yetişkin, Y Çocuk, Z Bebek) — üç dilde. */
function guestCountsLine(counts: { adult: number; child: number; infant: number }, loc: SiteLocale): string {
  if (loc === 'en') {
    return `${counts.adult} Adult${counts.adult === 1 ? '' : 's'}${counts.child ? `, ${counts.child} Child${counts.child === 1 ? '' : 'ren'}` : ''}${counts.infant ? `, ${counts.infant} Infant${counts.infant === 1 ? '' : 's'}` : ''}`
  }
  if (loc === 'de') {
    return `${counts.adult} Erwachsene${counts.child ? `, ${counts.child} Kind${counts.child === 1 ? '' : 'er'}` : ''}${counts.infant ? `, ${counts.infant} Kleinkind${counts.infant === 1 ? '' : 'er'}` : ''}`
  }
  return `${counts.adult} Yetişkin${counts.child ? `, ${counts.child} Çocuk` : ''}${counts.infant ? `, ${counts.infant} Bebek` : ''}`
}

function cancellationEmailStrings(loc: SiteLocale) {
  if (loc === 'en') {
    return {
      pageTitle: 'Booking cancelled',
      heading: 'Your booking has been cancelled',
      greeting: (name: string) => `Dear ${name}, your booking has been successfully cancelled.`,
      refundInfoTitle: 'Refund information',
      refundWithAmount: (amount: number, currency: string) => `Your payment of ${emailMoney(amount, currency, 'en')} will be refunded.`,
      refundGeneric: 'Your payment will be refunded.',
      refundEta: 'Your refund will be completed within 3–10 business days, depending on your bank.',
      refundHelp: 'Please contact us for further assistance.',
      reservationNo: 'Booking ref.',
      tour: 'Tour',
      date: 'Date',
      guests: 'Guests',
      total: 'Total',
    }
  }
  if (loc === 'de') {
    return {
      pageTitle: 'Buchung storniert',
      heading: 'Ihre Buchung wurde storniert',
      greeting: (name: string) => `Sehr geehrte(r) ${name}, Ihre Buchung wurde erfolgreich storniert.`,
      refundInfoTitle: 'Rückerstattungsinformationen',
      refundWithAmount: (amount: number, currency: string) => `Ihre Zahlung in Höhe von ${emailMoney(amount, currency, 'de')} wird erstattet.`,
      refundGeneric: 'Ihre Zahlung wird erstattet.',
      refundEta: 'Die Rückerstattung wird je nach Bank innerhalb von 3–10 Werktagen abgeschlossen.',
      refundHelp: 'Bitte kontaktieren Sie uns für weitere Unterstützung.',
      reservationNo: 'Buchungsnr.',
      tour: 'Tour',
      date: 'Datum',
      guests: 'Gäste',
      total: 'Gesamt',
    }
  }
  return {
    pageTitle: 'Rezervasyon İptal',
    heading: 'Rezervasyonunuz iptal edildi',
    greeting: (name: string) => `Sayın ${name}, rezervasyonunuz başarıyla iptal edilmiştir.`,
    refundInfoTitle: 'İade bilgisi',
    refundWithAmount: (amount: number, currency: string) => `${emailMoney(amount, currency)} tutarındaki ödemeniz iade edilecektir.`,
    refundGeneric: 'Ödemeniz iade edilecektir.',
    refundEta: 'İade süreciniz bankanıza göre 3–10 iş günü içinde tamamlanır.',
    refundHelp: 'Daha fazla yardım için bize ulaşın.',
    reservationNo: 'Rezervasyon no',
    tour: 'Tur',
    date: 'Tarih',
    guests: 'Misafirler',
    total: 'Toplam',
  }
}

function buildCancellationCustomerHtml(o: CancellationEmailOpts): string {
  const loc = normalizeBookingFlowLocale(o.siteLocale)
  const s = cancellationEmailStrings(loc)
  const date = formatEmailBookingDate(o.date, loc)
  const refund = o.refundOk
    ? `${o.refundAmount != null ? s.refundWithAmount(o.refundAmount, o.currency) : s.refundGeneric} ${s.refundEta}`
    : o.refundStatus === 'refund_failed' && o.refundErrMsg
      ? `${o.refundErrMsg}\n${s.refundHelp}`
      : ''

  return renderEmail({
    locale: stringLocale(loc),
    title: s.pageTitle,
    preheader: `${o.tourTitle} · ${whenLine(date, o.time)}`,
    sections: [
      emailIntro({ icon: 'x', title: s.heading, text: s.greeting(`${o.customer.firstName} ${o.customer.lastName}`.trim() || '—') }) +
        (refund ? gap(24) + emailNote(s.refundInfoTitle, refund) : ''),
      emailRows([
        { icon: 'hash', label: s.reservationNo, value: `#${shortReservationCode(o.bookingId)}` },
        { icon: 'boat', label: s.tour, value: o.tourTitle },
        { icon: 'calendar', label: s.date, value: whenLine(date, o.time) },
        { icon: 'users', label: s.guests, value: guestCountsLine(o.counts, loc) },
        { icon: 'wallet', label: s.total, value: emailMoney(o.totalPrice, o.currency, loc), strong: true },
      ]),
    ],
  })
}

function buildCancellationAdminHtml(o: CancellationEmailOpts): string {
  const by =
    o.cancelledBy === 'customer'
      ? 'Müşteri tarafından iptal edildi.'
      : o.cancelledBy === 'admin'
        ? 'Yönetici tarafından iptal edildi.'
        : o.cancelledBy
          ? `Yönetici tarafından iptal edildi (${o.cancelledBy}).`
          : 'Rezervasyon iptal edildi.'
  const refund = o.refundOk
    ? `Başarılı${o.refundAmount != null ? ` — ${emailMoney(o.refundAmount, o.currency)}` : ''}`
    : o.refundStatus === 'refund_failed'
      ? `Başarısız${o.refundErrMsg ? ` — ${o.refundErrMsg}` : ''}`
      : !o.refundStatus
        ? 'Uygulanamaz (online ödeme yok)'
        : ''

  return renderEmail({
    locale: 'tr',
    audience: 'admin',
    title: 'Rezervasyon iptal edildi',
    preheader: `${o.tourTitle} · ${o.customer.firstName} ${o.customer.lastName}`,
    sections: [
      emailIntro({ title: 'Rezervasyon iptal edildi', text: by }) + (refund ? gap(24) + emailNote('İade', refund) : ''),
      emailHeading('Rezervasyon') +
        emailRows([
          { icon: 'boat', label: 'Tur', value: o.tourTitle },
          { icon: 'calendar', label: 'Tarih', value: whenLine(formatDate(o.date), o.time) },
          { icon: 'users', label: 'Misafirler', value: guestCountsLine(o.counts, 'tr') },
          { icon: 'hash', label: 'Rezervasyon no', value: o.bookingId },
          { icon: 'wallet', label: 'Toplam', value: emailMoney(o.totalPrice, o.currency), strong: true },
        ]),
      emailHeading('Müşteri') + emailRows(customerRows(o.customer)),
    ],
  })
}

/**
 * İptal sonrası müşteri ve admin'e bildirim e-postası gönderir.
 * RESEND_API_KEY yoksa sessizce atlar.
 */
export async function sendBookingCancelledEmails(opts: CancellationEmailOpts): Promise<void> {
  const resend = getResend()
  if (!resend) {
    console.warn('[email] İptal e-postası gönderilmedi: RESEND_API_KEY tanımlı değil.')
    return
  }
  const from = getFrom()

  const cancelLoc = normalizeBookingFlowLocale(opts.siteLocale)
  const cancelSubject = cancelLoc === 'en'
    ? `Your booking has been cancelled — ${opts.tourTitle}`
    : cancelLoc === 'de'
      ? `Ihre Buchung wurde storniert — ${opts.tourTitle}`
      : `Rezervasyonunuz iptal edildi — ${opts.tourTitle}`

  const adminEmails = getAdminNotificationEmails()
  const [customerResult, adminResult] = await Promise.allSettled([
    resend.emails.send({
      from,
      to: [opts.customer.email],
      subject: cancelSubject,
      html: buildCancellationCustomerHtml(opts),
    }),
    adminEmails.length > 0
      ? sendToAdminRecipients(resend, {
          from,
          subject: `İptal bildirimi: ${opts.tourTitle} – ${opts.date}`,
          html: buildCancellationAdminHtml(opts),
          logContext: opts.bookingId,
        }).then(() => ({ data: null, error: null }))
      : Promise.resolve({ data: null, error: null }),
  ])

  if (customerResult.status === 'fulfilled' && customerResult.value.error) {
    console.error('[email] İptal müşteri e-postası gönderilemedi:', opts.bookingId, customerResult.value.error)
  }
  if (adminResult.status === 'fulfilled' && adminResult.value.error) {
    console.error('[email] İptal admin e-postası gönderilemedi:', opts.bookingId, adminResult.value.error)
  }
}

export interface ContactFormPayload {
  name: string
  groupSize: number
  /** YYYY-AA-GG; formda isteğe bağlı */
  tourDate?: string
  email: string
  phone?: string
  message: string
}

function buildContactFormEmailHtml(p: ContactFormPayload): string {
  const sentAt = new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'long', timeStyle: 'short' })
  return renderEmail({
    locale: 'tr',
    audience: 'admin',
    title: 'İletişim formu',
    preheader: `${p.name}: ${p.message.slice(0, 120)}`,
    sections: [
      emailIntro({
        title: 'Yeni iletişim formu mesajı',
        text: 'Bu e-postayı yanıtlarsanız cevabınız doğrudan ziyaretçiye gider.',
      }) +
        gap(24) +
        emailNote('Mesaj', p.message),
      emailRows([
        { icon: 'user', label: 'Ad soyad', value: p.name },
        { icon: 'phone', label: 'Telefon', value: p.phone ?? '', href: telHref(p.phone ?? '') },
        { icon: 'mail', label: 'E-posta', value: p.email, href: `mailto:${p.email}` },
        { icon: 'users', label: 'Kişi sayısı', value: String(p.groupSize) },
        { icon: 'calendar', label: 'Tur tarihi', value: p.tourDate ? privateTourDateLabel(p.tourDate, 'tr-TR') : '' },
        { icon: 'clock', label: 'Gönderim', value: sentAt },
      ]),
    ],
  })
}

export type YachtInquiryEmailPayload = {
  yachtName: string
  yachtSlug: string
  location?: string
  rentalType?: 'daily' | 'overnight'
  date: string
  checkIn?: string
  checkOut?: string
  nights?: number
  /** E-posta konusu ve özet satırı için kısa metin */
  summaryLine?: string
  guestCount: number
  firstName: string
  lastName: string
  email: string
  phone: string
  message: string
  priceFrom?: number
  currency?: string
}

function buildYachtInquiryEmailHtml(p: YachtInquiryEmailPayload): string {
  const overnight = p.rentalType === 'overnight'
  const nights = p.nights != null ? `${p.nights} gece` : ''
  return renderEmail({
    locale: 'tr',
    audience: 'admin',
    title: 'Yat müsaitlik talebi',
    preheader: `${p.yachtName} · ${p.summaryLine ?? p.date}`,
    sections: [
      emailIntro({
        title: 'Yeni yat müsaitlik talebi',
        text: 'Bu e-postayı yanıtlarsanız cevabınız doğrudan müşteriye gider.',
      }) + (p.message?.trim() ? gap(24) + emailNote('Mesaj', p.message) : ''),
      emailHeading('Talep') +
        emailRows([
          { icon: 'boat', label: 'Yat', value: p.yachtName },
          { icon: 'pin', label: 'Konum', value: p.location ?? '' },
          { icon: 'calendar', label: 'Tarih', value: p.summaryLine ?? formatDate(p.date) },
          { icon: 'clock', label: 'Kiralama', value: overnight ? `Konaklamalı${nights ? ` · ${nights}` : ''}` : 'Günlük · 7 saat' },
          overnight && !!p.checkIn && !!p.checkOut && { icon: 'calendar', label: 'Konaklama', value: `${p.checkIn} → ${p.checkOut}` },
          { icon: 'users', label: 'Misafir', value: String(p.guestCount) },
          p.priceFrom != null && {
            icon: 'wallet',
            label: overnight ? 'Toplam fiyat' : 'Günlük fiyat',
            value: emailMoney(p.priceFrom, p.currency ?? 'TRY'),
            strong: true,
          },
        ]),
      emailHeading('Müşteri') + emailRows(customerRows(p)),
    ],
  })
}

/**
 * Yat müsaitlik formu — admin bildirimi (RESEND_API_KEY + ADMIN_EMAIL).
 */
export type YachtDepositPaidEmailPayload = {
  bookingId: string
  amount: number
  currency: string
  pageTitle: string
  charterDate?: string
  locale?: 'tr' | 'en'
  /** Resmi fatura ayrı e-postayla gidecek. */
  invoiceFollows?: boolean
  customer: {
    firstName: string
    lastName: string
    email: string
    phone?: string
    note?: string
  }
}

function buildYachtDepositCustomerEmailHtml(p: YachtDepositPaidEmailPayload): string {
  const isEn = p.locale === 'en'
  const loc: SiteLocale = isEn ? 'en' : 'tr'
  const name = `${p.customer.firstName} ${p.customer.lastName}`.trim()
  const title = isEn ? 'Deposit payment received' : 'Kapora ödemeniz alındı'
  return renderEmail({
    locale: loc,
    title,
    preheader: emailMoney(p.amount, p.currency, loc),
    sections: [
      emailIntro({
        icon: 'check',
        iconTone: 'green',
        title,
        text: isEn
          ? `Thank you, ${name}. We have received your yacht charter deposit. Our team will contact you shortly regarding availability and charter details.`
          : `Teşekkürler ${name}. Özel yat kiralama kaporanız tarafımıza ulaştı. Ekibimiz müsaitlik ve kiralama detayları için kısa süre içinde sizinle iletişime geçecektir.`,
      }),
      emailRows([
        {
          icon: 'calendar',
          label: isEn ? 'Preferred date' : 'Tercih edilen tarih',
          value: p.charterDate ? formatEmailBookingDate(p.charterDate, loc) : '',
        },
        { icon: 'edit', label: isEn ? 'Your note' : 'Notunuz', value: p.customer.note ?? '' },
        { icon: 'card', label: isEn ? 'Amount paid' : 'Ödenen tutar', value: emailMoney(p.amount, p.currency, loc), strong: true },
      ]) + (p.invoiceFollows ? gap(18) + emailSmall(esc(INVOICE_FOLLOWS[loc])) : ''),
    ],
  })
}

function buildYachtDepositAdminEmailHtml(p: YachtDepositPaidEmailPayload): string {
  return renderEmail({
    locale: 'tr',
    audience: 'admin',
    title: 'Yat kapora ödemesi alındı',
    preheader: `${p.customer.firstName} ${p.customer.lastName} · ${emailMoney(p.amount, p.currency)}`,
    sections: [
      emailIntro({
        title: 'Yat kapora ödemesi alındı',
        text: 'Müsaitlik ve kiralama detayları için müşteriyle iletişime geçin.',
      }) + (p.customer.note?.trim() ? gap(24) + emailNote('Müşteri notu', p.customer.note) : ''),
      emailRows([
        ...customerRows(p.customer),
        { icon: 'calendar', label: 'Tercih edilen tarih', value: p.charterDate ? formatDate(p.charterDate) : '' },
        { icon: 'hash', label: 'Rezervasyon no', value: p.bookingId },
        { icon: 'card', label: 'Ödenen tutar', value: emailMoney(p.amount, p.currency), strong: true },
      ]),
    ],
  })
}

export async function sendYachtDepositPaidEmails(p: YachtDepositPaidEmailPayload): Promise<void> {
  const resend = getResend()
  if (!resend) {
    console.warn('[email] Yat kapora: RESEND yapılandırılmamış')
    return
  }
  const from = getFrom()
  const isEn = p.locale === 'en'
  const customerSubject = isEn
    ? `Deposit received — ${getSiteName() || 'Yacht charter'}`
    : `Kapora ödemeniz alındı — ${getSiteName() || 'Yat kiralama'}`

  const { error: custErr } = await resend.emails.send({
    from,
    to: [p.customer.email],
    subject: customerSubject,
    html: buildYachtDepositCustomerEmailHtml(p),
  })
  if (custErr) console.error('[email] Yat kapora müşteri maili:', custErr)

  await sendToAdminRecipients(resend, {
    from,
    subject: `Yat kapora ödendi: ${p.customer.firstName} ${p.customer.lastName} — ${emailMoney(p.amount, p.currency)}`,
    html: buildYachtDepositAdminEmailHtml(p),
    replyTo: p.customer.email,
    logContext: p.bookingId,
  })
}

export async function sendYachtInquiryEmail(
  payload: YachtInquiryEmailPayload
): Promise<{ ok: boolean; error?: string }> {
  const resend = getResend()
  if (!resend) return { ok: false, error: 'E-posta yapılandırılmamış' }
  const recipients = getAdminNotificationEmails()
  if (recipients.length === 0) return { ok: false, error: 'Alıcı e-posta yok (ADMIN_EMAIL tanımlayın)' }
  const from = getFrom()
  const subjTail = payload.summaryLine ?? payload.date
  await sendToAdminRecipients(resend, {
    from,
    subject: `Yat talebi: ${payload.yachtName} — ${subjTail}`,
    html: buildYachtInquiryEmailHtml(payload),
    replyTo: payload.email,
    logContext: payload.yachtName,
  })
  return { ok: true }
}

/** Özel tur rezervasyon talebi (ödeme yok) — bkz. lib/sanity/privateTour.ts. */
export type PrivateTourRequestEmailPayload = {
  bookingId: string
  /** Sanity tur _id — müşteri e-postasındaki tur fotoğrafı için. */
  tourId?: string
  tourTitle: string
  date: string
  time?: string
  counts: { adult: number; child: number; infant: number }
  /** Müşterinin seçtiği tekne (turda tekne seçimi varsa). */
  boatName?: string
  groupPrice: number
  currency: string
  customer: { firstName: string; lastName: string; email: string; phone: string; note?: string }
  siteLocale?: SiteLocale
}

function privateTourRequestStrings(loc: SiteLocale) {
  switch (loc) {
    case 'en':
      return {
        subject: 'We received your private tour request',
        title: 'Your request has been received',
        intro: (name: string) =>
          `Hello ${name}, thank you for your private tour request. Our team will check availability and contact you shortly to confirm. No payment is taken at this stage.`,
        tour: 'Tour', boat: 'Boat', date: 'Date', time: 'Time', guests: 'Guests', price: 'Group price',
        priceNote: 'Total for the whole group, regardless of the number of guests.',
        ref: 'Request no.', dateTag: 'en-GB',
        guestsLine: (n: number) => `${n} ${n === 1 ? 'guest' : 'guests'}`,
      }
    case 'de':
      return {
        subject: 'Wir haben Ihre Anfrage für eine Privattour erhalten',
        title: 'Ihre Anfrage ist eingegangen',
        intro: (name: string) =>
          `Hallo ${name}, vielen Dank für Ihre Anfrage für eine Privattour. Unser Team prüft die Verfügbarkeit und meldet sich in Kürze zur Bestätigung bei Ihnen. In diesem Schritt wird keine Zahlung erhoben.`,
        tour: 'Tour', boat: 'Yacht', date: 'Datum', time: 'Uhrzeit', guests: 'Personen', price: 'Gruppenpreis',
        priceNote: 'Gesamtpreis für die ganze Gruppe, unabhängig von der Personenzahl.',
        ref: 'Anfrage-Nr.', dateTag: 'de-DE',
        guestsLine: (n: number) => `${n} ${n === 1 ? 'Person' : 'Personen'}`,
      }
    case 'ru':
      return {
        subject: 'Мы получили ваш запрос на индивидуальный тур',
        title: 'Ваш запрос получен',
        intro: (name: string) =>
          `Здравствуйте, ${name}! Спасибо за запрос на индивидуальный тур. Наша команда проверит наличие мест и в ближайшее время свяжется с вами для подтверждения. На этом этапе оплата не взимается.`,
        tour: 'Тур', boat: 'Яхта', date: 'Дата', time: 'Время', guests: 'Гости', price: 'Цена за группу',
        priceNote: 'Общая стоимость для всей группы, независимо от количества гостей.',
        ref: 'Номер запроса', dateTag: 'ru-RU',
        guestsLine: (n: number) => `Гостей: ${n}`,
      }
    default:
      return {
        subject: 'Özel tur talebinizi aldık',
        title: 'Talebiniz alındı',
        intro: (name: string) =>
          `Merhaba ${name}, özel tur talebiniz için teşekkür ederiz. Ekibimiz uygunluğu kontrol edip onay için en kısa sürede sizinle iletişime geçecek. Bu aşamada ödeme alınmaz.`,
        tour: 'Tur', boat: 'Tekne', date: 'Tarih', time: 'Saat', guests: 'Kişi sayısı', price: 'Grup fiyatı',
        priceNote: 'Kişi sayısından bağımsız, tüm grup için toplam fiyattır.',
        ref: 'Talep no', dateTag: 'tr-TR',
        guestsLine: (n: number) => `${n} kişi`,
      }
  }
}

function privateTourDateLabel(dateStr: string, tag: string): string {
  const raw = /^\d{4}-\d{2}-\d{2}/.test(dateStr) ? dateStr.slice(0, 10) : dateStr
  const d = new Date(`${raw}T12:00:00`)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString(tag, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

function buildPrivateTourRequestHtml(
  p: PrivateTourRequestEmailPayload,
  audience: 'customer' | 'admin',
  photoUrl?: string
): string {
  const admin = audience === 'admin'
  const loc: SiteLocale = admin ? 'tr' : (p.siteLocale ?? 'tr')
  const t = privateTourRequestStrings(loc)
  const title = admin ? 'Yeni özel tur talebi' : t.title
  const date = privateTourDateLabel(p.date, t.dateTag)

  return renderEmail({
    locale: loc,
    audience,
    title,
    preheader: `${p.tourTitle} · ${whenLine(date, p.time)}`,
    sections: [
      emailIntro({
        title,
        text: admin
          ? 'Ödeme alınmadı. Talep, yönetim panelindeki Rezervasyonlar listesinde “Beklemede” durumunda, sınıfı “Özel tur (grup)” olarak görünüyor. Müşteriyle iletişime geçip onaylayın.'
          : t.intro(p.customer.firstName || ''),
        ...(admin || photoUrl ? {} : { icon: 'check' as const, iconTone: 'green' as const }),
      }) +
        (photoUrl ? gap(24) + emailPhoto(photoUrl, p.tourTitle) : '') +
        (admin && p.customer.note?.trim() ? gap(24) + emailNote('Müşteri notu', p.customer.note) : ''),
      (admin ? emailHeading('Talep') : '') +
        emailRows([
          { icon: 'ticket', label: t.tour, value: p.tourTitle },
          { icon: 'boat', label: t.boat, value: p.boatName ?? '' },
          { icon: 'calendar', label: t.date, value: date },
          { icon: 'clock', label: t.time, value: p.time ?? '' },
          {
            icon: 'users',
            label: t.guests,
            value: admin ? guestCountsLine(p.counts, 'tr') : t.guestsLine(p.counts.adult + p.counts.child + p.counts.infant),
          },
          { icon: 'hash', label: t.ref, value: `#${shortReservationCode(p.bookingId)}` },
          { icon: 'wallet', label: t.price, value: emailMoney(p.groupPrice, p.currency, loc), strong: true },
        ]) +
        gap(18) +
        emailSmall(esc(t.priceNote)),
      admin && emailHeading('Müşteri') + emailRows(customerRows(p.customer)),
    ],
  })
}

/** Özel tur talebi: müşteriye "talebiniz alındı", adminlere bildirim. Hata fırlatmaz. */
export async function sendPrivateTourRequestEmails(payload: PrivateTourRequestEmailPayload): Promise<void> {
  const resend = getResend()
  if (!resend) {
    console.warn('[email] Özel tur talebi e-postası gönderilmedi: RESEND_API_KEY tanımlı değil.')
    return
  }
  const from = getFrom()
  const t = privateTourRequestStrings(payload.siteLocale ?? 'tr')
  const { error } = await resend.emails.send({
    from,
    to: [payload.customer.email],
    subject: `${t.subject} – ${payload.tourTitle}`,
    html: buildPrivateTourRequestHtml(payload, 'customer', await fetchTourHeroImageUrl(payload.tourId)),
  })
  if (error) console.error('[email] Özel tur talebi müşteri e-postası gönderilemedi:', payload.bookingId, error)
  await sendToAdminRecipients(resend, {
    from,
    subject: `Özel tur talebi: ${payload.tourTitle} – ${payload.date}`,
    html: buildPrivateTourRequestHtml(payload, 'admin'),
    replyTo: payload.customer.email,
    logContext: payload.bookingId,
  })
}

/**
 * İletişim formu gönderiminde admin'e e-posta atar.
 * RESEND_API_KEY ve ADMIN_EMAIL ayarlı olmalı.
 */
export async function sendContactFormEmail(payload: ContactFormPayload): Promise<{ ok: boolean; error?: string }> {
  const resend = getResend()
  if (!resend) return { ok: false, error: 'E-posta yapılandırılmamış' }
  const recipients = getAdminNotificationEmails()
  if (recipients.length === 0) return { ok: false, error: 'Alıcı e-posta yok (ADMIN_EMAIL tanımlayın)' }
  const from = getFrom()
  const delivered = await sendToAdminRecipients(resend, {
    from,
    subject: `İletişim formu: ${payload.name}`,
    html: buildContactFormEmailHtml(payload),
    replyTo: payload.email,
    logContext: payload.email,
  })
  if (delivered === 0) {
    return { ok: false, error: 'Mesaj iletilemedi. Lütfen daha sonra tekrar deneyin veya WhatsApp üzerinden yazın.' }
  }
  return { ok: true }
}

// ─── İade talebi e-postaları (yeni akış) ──────────────────────────────────────

export type RefundRequestEmailOpts = {
  bookingId: string
  tourTitle: string
  date: string
  time?: string | null
  customer: { firstName: string; lastName: string; email: string; phone?: string | null }
  amount: number
  currency: string
  reason?: string | null
  manageUrl?: string | null
  siteLocale?: SiteLocale
}

function refundRequestEmailStrings(loc: SiteLocale) {
  if (loc === 'en') {
    return {
      pageTitle: 'Refund Request Received',
      heading: 'We have received your refund request',
      greeting: (name: string) => `Dear ${name}, your refund request has been forwarded to our team.`,
      etaNote: 'It will be resolved within 24 hours.',
      reservationNo: 'Booking ref.',
      tour: 'Tour',
      date: 'Date',
      requestedAmount: 'Requested refund',
      reasonLabel: 'Reason',
    }
  }
  if (loc === 'de') {
    return {
      pageTitle: 'Rückerstattungsantrag eingegangen',
      heading: 'Ihr Rückerstattungsantrag ist eingegangen',
      greeting: (name: string) => `Sehr geehrte(r) ${name}, Ihr Rückerstattungsantrag wurde an unser Team weitergeleitet.`,
      etaNote: 'Er wird innerhalb von 24 Stunden bearbeitet.',
      reservationNo: 'Buchungsnr.',
      tour: 'Tour',
      date: 'Datum',
      requestedAmount: 'Beantragte Rückerstattung',
      reasonLabel: 'Grund',
    }
  }
  return {
    pageTitle: 'İade Talebi Alındı',
    heading: 'İade talebiniz alındı',
    greeting: (name: string) => `Sayın ${name}, iade talebiniz yöneticilerimize iletildi.`,
    etaNote: '24 saat içinde sonuçlanacaktır.',
    reservationNo: 'Rezervasyon no',
    tour: 'Tur',
    date: 'Tarih',
    requestedAmount: 'Talep edilen iade',
    reasonLabel: 'Talep nedeni',
  }
}

function refundRequestCustomerHtml(o: RefundRequestEmailOpts): string {
  const loc = normalizeBookingFlowLocale(o.siteLocale)
  const s = refundRequestEmailStrings(loc)
  const date = formatEmailBookingDate(o.date, loc)
  return renderEmail({
    locale: stringLocale(loc),
    title: s.pageTitle,
    preheader: s.etaNote,
    sections: [
      emailIntro({
        icon: 'clock',
        title: s.heading,
        text: `${s.greeting(`${o.customer.firstName} ${o.customer.lastName}`.trim() || '—')} ${s.etaNote}`,
      }),
      emailRows([
        { icon: 'hash', label: s.reservationNo, value: `#${shortReservationCode(o.bookingId)}` },
        { icon: 'boat', label: s.tour, value: o.tourTitle },
        { icon: 'calendar', label: s.date, value: whenLine(date, o.time) },
        { icon: 'edit', label: s.reasonLabel, value: o.reason ?? '' },
        { icon: 'wallet', label: s.requestedAmount, value: emailMoney(o.amount, o.currency, loc), strong: true },
      ]),
    ],
  })
}

function refundRequestAdminHtml(o: RefundRequestEmailOpts): string {
  return renderEmail({
    locale: 'tr',
    audience: 'admin',
    title: 'Yeni iade talebi',
    preheader: `${o.tourTitle} · ${emailMoney(o.amount, o.currency)}`,
    sections: [
      emailIntro({ title: 'Yeni iade talebi', text: 'Müşteri, online ödenen rezervasyonu için iade talebi oluşturdu.' }) +
        (o.reason?.trim() ? gap(24) + emailNote('Talep nedeni', o.reason) : '') +
        (o.manageUrl?.trim() ? gap(20) + emailButton('Yönetim panelinde aç', o.manageUrl.trim()) : ''),
      emailHeading('Rezervasyon') +
        emailRows([
          { icon: 'boat', label: 'Tur', value: o.tourTitle },
          { icon: 'calendar', label: 'Tarih', value: whenLine(formatDate(o.date), o.time) },
          { icon: 'hash', label: 'Rezervasyon no', value: o.bookingId },
          { icon: 'wallet', label: 'Talep edilen tutar', value: emailMoney(o.amount, o.currency), strong: true },
        ]),
      emailHeading('Müşteri') + emailRows(customerRows(o.customer)),
    ],
  })
}

export async function sendRefundRequestReceivedEmails(opts: RefundRequestEmailOpts): Promise<void> {
  const resend = getResend()
  if (!resend) {
    console.warn('[email] İade talebi e-postası gönderilmedi: RESEND_API_KEY tanımlı değil.')
    return
  }
  const from = getFrom()
  const refundReqLoc = normalizeBookingFlowLocale(opts.siteLocale)
  const refundReqSubject = refundReqLoc === 'en'
    ? `Your refund request has been received — ${opts.tourTitle}`
    : refundReqLoc === 'de'
      ? `Ihr Rückerstattungsantrag ist eingegangen — ${opts.tourTitle}`
      : `İade talebiniz alındı — ${opts.tourTitle}`
  const [c, a] = await Promise.allSettled([
    resend.emails.send({
      from,
      to: [opts.customer.email],
      subject: refundReqSubject,
      html: refundRequestCustomerHtml(opts),
    }),
    getAdminNotificationEmails().length > 0
      ? sendToAdminRecipients(resend, {
          from,
          subject: `Yeni İade Talebi: ${opts.tourTitle} – ${opts.date}`,
          html: refundRequestAdminHtml(opts),
          logContext: opts.bookingId,
        }).then(() => ({ data: null, error: null }))
      : Promise.resolve({ data: null, error: null }),
  ])
  if (c.status === 'fulfilled' && c.value.error) {
    console.error('[email] İade talebi (müşteri) gönderilemedi:', opts.bookingId, c.value.error)
  }
  if (a.status === 'fulfilled' && a.value.error) {
    console.error('[email] İade talebi (admin) gönderilemedi:', opts.bookingId, a.value.error)
  }
}

export type RefundDecisionEmailOpts = {
  bookingId: string
  tourTitle: string
  date: string
  time?: string | null
  customer: { firstName: string; lastName: string; email: string }
  amount: number
  currency: string
  /** Onayda yapılan iade tipi. */
  refundType?: 'void' | 'credit' | null
  /** Reddedildiyse sebep. */
  reason?: string | null
  siteLocale?: SiteLocale
}

function refundApprovedEmailStrings(loc: SiteLocale) {
  if (loc === 'en') {
    return {
      pageTitle: 'Your Refund Has Been Approved',
      heading: 'Your refund request has been approved',
      greeting: (name: string) => `Dear ${name}, your refund request has been approved and your booking has been cancelled.`,
      speedVoid: 'The refund has been notified to your bank; the amount usually appears back on your card within a few hours.',
      speedCredit: 'The refund has been notified to your bank; depending on your bank, it may take 3–10 business days to appear on your card.',
      reservationNo: 'Booking ref.',
      tour: 'Tour',
      date: 'Date',
      refundAmount: 'Refund amount',
    }
  }
  if (loc === 'de') {
    return {
      pageTitle: 'Ihre Rückerstattung wurde genehmigt',
      heading: 'Ihr Rückerstattungsantrag wurde genehmigt',
      greeting: (name: string) => `Sehr geehrte(r) ${name}, Ihr Rückerstattungsantrag wurde genehmigt und Ihre Buchung wurde storniert.`,
      speedVoid: 'Die Rückerstattung wurde Ihrer Bank gemeldet; der Betrag erscheint in der Regel innerhalb weniger Stunden auf Ihrer Karte.',
      speedCredit: 'Die Rückerstattung wurde Ihrer Bank gemeldet; je nach Bank kann es 3–10 Werktage dauern, bis der Betrag auf Ihrer Karte erscheint.',
      reservationNo: 'Buchungsnr.',
      tour: 'Tour',
      date: 'Datum',
      refundAmount: 'Erstattungsbetrag',
    }
  }
  return {
    pageTitle: 'İade talebiniz onaylandı',
    heading: 'İade talebiniz onaylandı',
    greeting: (name: string) => `Sayın ${name}, iade talebiniz onaylandı ve rezervasyonunuz iptal edildi.`,
    speedVoid: 'İade bankaya bildirildi; tutar genellikle birkaç saat içinde kartınıza geri yansır.',
    speedCredit: 'İade bankaya bildirildi; banka süreçlerine göre tutarın kartınıza yansıması 3–10 iş günü sürebilir.',
    reservationNo: 'Rezervasyon no',
    tour: 'Tur',
    date: 'Tarih',
    refundAmount: 'İade tutarı',
  }
}

function refundRejectedEmailStrings(loc: SiteLocale) {
  if (loc === 'en') {
    return {
      pageTitle: 'About Your Refund Request',
      heading: 'Your refund request has been declined',
      greeting: (name: string) => `Dear ${name}, we reviewed your refund request but were unable to approve it at this time.`,
      reasonLabel: 'Reason',
      reservationNo: 'Booking ref.',
      tour: 'Tour',
      date: 'Date',
    }
  }
  if (loc === 'de') {
    return {
      pageTitle: 'Zu Ihrem Rückerstattungsantrag',
      heading: 'Ihr Rückerstattungsantrag wurde abgelehnt',
      greeting: (name: string) => `Sehr geehrte(r) ${name}, wir haben Ihren Rückerstattungsantrag geprüft, konnten ihn derzeit jedoch nicht genehmigen.`,
      reasonLabel: 'Grund',
      reservationNo: 'Buchungsnr.',
      tour: 'Tour',
      date: 'Datum',
    }
  }
  return {
    pageTitle: 'İade talebiniz reddedildi',
    heading: 'İade talebiniz reddedildi',
    greeting: (name: string) => `Sayın ${name}, iade talebinizi inceledik ancak şu an için onaylayamadık.`,
    reasonLabel: 'Ret nedeni',
    reservationNo: 'Rezervasyon no',
    tour: 'Tur',
    date: 'Tarih',
  }
}

function refundApprovedCustomerHtml(o: RefundDecisionEmailOpts): string {
  const loc = normalizeBookingFlowLocale(o.siteLocale)
  const s = refundApprovedEmailStrings(loc)
  const date = formatEmailBookingDate(o.date, loc)
  return renderEmail({
    locale: stringLocale(loc),
    title: s.pageTitle,
    preheader: `${s.refundAmount}: ${emailMoney(o.amount, o.currency, loc)}`,
    sections: [
      emailIntro({
        icon: 'check',
        iconTone: 'green',
        title: s.heading,
        text: `${s.greeting(`${o.customer.firstName} ${o.customer.lastName}`.trim() || '—')} ${o.refundType === 'void' ? s.speedVoid : s.speedCredit}`,
      }),
      emailRows([
        { icon: 'hash', label: s.reservationNo, value: `#${shortReservationCode(o.bookingId)}` },
        { icon: 'boat', label: s.tour, value: o.tourTitle },
        { icon: 'calendar', label: s.date, value: whenLine(date, o.time) },
        { icon: 'wallet', label: s.refundAmount, value: emailMoney(o.amount, o.currency, loc), strong: true },
      ]),
    ],
  })
}

function refundRejectedCustomerHtml(o: RefundDecisionEmailOpts): string {
  const loc = normalizeBookingFlowLocale(o.siteLocale)
  const s = refundRejectedEmailStrings(loc)
  const date = formatEmailBookingDate(o.date, loc)
  return renderEmail({
    locale: stringLocale(loc),
    title: s.pageTitle,
    preheader: `${o.tourTitle} · ${whenLine(date, o.time)}`,
    sections: [
      emailIntro({
        icon: 'x',
        title: s.heading,
        text: s.greeting(`${o.customer.firstName} ${o.customer.lastName}`.trim() || '—'),
      }) + (o.reason?.trim() ? gap(24) + emailNote(s.reasonLabel, o.reason) : ''),
      emailRows([
        { icon: 'hash', label: s.reservationNo, value: `#${shortReservationCode(o.bookingId)}` },
        { icon: 'boat', label: s.tour, value: o.tourTitle },
        { icon: 'calendar', label: s.date, value: whenLine(date, o.time) },
      ]),
    ],
  })
}

export async function sendRefundApprovedEmails(opts: RefundDecisionEmailOpts): Promise<void> {
  const resend = getResend()
  if (!resend) {
    console.warn('[email] İade onay e-postası gönderilmedi: RESEND_API_KEY tanımlı değil.')
    return
  }
  const from = getFrom()
  const approveLoc = normalizeBookingFlowLocale(opts.siteLocale)
  const approveSubject = approveLoc === 'en'
    ? `Your refund has been approved — ${opts.tourTitle}`
    : approveLoc === 'de'
      ? `Ihre Rückerstattung wurde genehmigt — ${opts.tourTitle}`
      : `İade talebiniz onaylandı — ${opts.tourTitle}`
  const { error } = await resend.emails.send({
    from,
    to: [opts.customer.email],
    subject: approveSubject,
    html: refundApprovedCustomerHtml(opts),
  })
  if (error) {
    console.error('[email] İade onay (müşteri) e-postası gönderilemedi:', opts.bookingId, error)
  }
}

export async function sendRefundRejectedEmails(opts: RefundDecisionEmailOpts): Promise<void> {
  const resend = getResend()
  if (!resend) {
    console.warn('[email] İade ret e-postası gönderilmedi: RESEND_API_KEY tanımlı değil.')
    return
  }
  const from = getFrom()
  const rejectLoc = normalizeBookingFlowLocale(opts.siteLocale)
  const rejectSubject = rejectLoc === 'en'
    ? `About your refund request — ${opts.tourTitle}`
    : rejectLoc === 'de'
      ? `Zu Ihrem Rückerstattungsantrag — ${opts.tourTitle}`
      : `İade talebiniz hakkında bilgi — ${opts.tourTitle}`
  const { error } = await resend.emails.send({
    from,
    to: [opts.customer.email],
    subject: rejectSubject,
    html: refundRejectedCustomerHtml(opts),
  })
  if (error) {
    console.error('[email] İade ret (müşteri) e-postası gönderilemedi:', opts.bookingId, error)
  }
}
