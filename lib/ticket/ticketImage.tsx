import { ImageResponse } from 'next/og'
import QRCode from 'qrcode'
import type { SiteLocale } from '@/lib/i18n/config'
import { formatMoney } from '@/lib/money'
import { loadSatoriFonts as loadFonts, SATORI_FONT_FAMILY, toDataUrl } from '@/lib/og/satoriAssets'

/**
 * WhatsApp onay mesajının başlık görseli — bilet sayfası, PDF ve e-postalarla aynı düzen:
 * logo, tur fotoğrafı, tarih | kalkış, kesik çizginin sağında QR olan biniş kartı.
 * 1080×1350 (4:5) — WhatsApp'ta kırpılmadan, büyük görünür.
 * QR, PDF bilet ve ekip tarayıcısıyla aynı içerik (bilet erişim linki).
 */

export type TicketImageData = {
  locale: SiteLocale
  tourTitle: string
  passengerName: string
  dateLabel: string
  time: string | null
  boardingTime: string | null
  meetingPoint: string
  className: string | null
  guests: string
  reservationCode: string
  qrPayload: string
  total: number
  paid: number
  /** Hiç online ödeme yok, tutarın tamamı kapıda nakit alınacak. */
  cashAtBoarding?: boolean
  currency: string
  logoUrl?: string | null
  /** Turun geniş kırpılmış fotoğrafı. */
  photoUrl?: string | null
}

const W = 1080
const H = 1350
const PRIMARY = '#2168b8'
const INK = '#131719'
const MUTED = '#6b7280'
const LINE = '#dfe3e8'

const L: Record<SiteLocale, Record<string, string>> = {
  tr: { date: 'Tarih', dep: 'Kalkış', board: 'Biniş', meet: 'Buluşma noktası', cls: 'Sınıf', guests: 'Misafir', pax: 'Yolcu', code: 'Rezervasyon kodu', total: 'Toplam', paid: 'Ödenen', rest: 'Kalan (kapıda nakit)', cash: 'Kapıda nakit ödenecek', scan: 'Binişte bu kodu okutun. Kalkıştan 30 dk önce iskelede olun.' },
  en: { date: 'Date', dep: 'Departure', board: 'Boarding', meet: 'Meeting point', cls: 'Class', guests: 'Guests', pax: 'Passenger', code: 'Booking code', total: 'Total', paid: 'Paid', rest: 'Cash at boarding', cash: 'Cash due at boarding', scan: 'Show this code at boarding. Be at the pier 30 min before departure.' },
  de: { date: 'Datum', dep: 'Abfahrt', board: 'Einstieg', meet: 'Treffpunkt', cls: 'Klasse', guests: 'Gäste', pax: 'Passagier', code: 'Buchungscode', total: 'Gesamt', paid: 'Bezahlt', rest: 'Rest (bar beim Einstieg)', cash: 'Bar beim Einstieg', scan: 'Diesen Code beim Einsteigen zeigen. 30 Min. vor Abfahrt am Steg sein.' },
  ru: { date: 'Дата', dep: 'Отправление', board: 'Посадка', meet: 'Место встречи', cls: 'Класс', guests: 'Гости', pax: 'Пассажир', code: 'Код брони', total: 'Итого', paid: 'Оплачено', rest: 'Наличными при посадке', cash: 'Наличными при посадке', scan: 'Покажите этот код при посадке. Будьте на причале за 30 мин.' },
}

function Field({ label, value, size = 34, color = INK }: { label: string; value: string; size?: number; color?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontSize: 25, fontWeight: 500, color: MUTED }}>{label}</div>
      <div style={{ fontSize: size, fontWeight: 800, color, marginTop: 2, lineHeight: 1.25 }}>{value}</div>
    </div>
  )
}

export async function renderTicketImage(d: TicketImageData): Promise<ImageResponse> {
  const t = L[d.locale] ?? L.tr
  const [fonts, qr, logo, photo] = await Promise.all([
    loadFonts(),
    QRCode.toDataURL(d.qrPayload, { margin: 0, width: 560, errorCorrectionLevel: 'M', color: { dark: INK, light: '#ffffff' } }),
    toDataUrl(d.logoUrl),
    toDataUrl(d.photoUrl),
  ])
  // satori bölünmez boşluğu yazı tipinde bulamayabiliyor; düz boşluk kullanılır.
  const money = (n: number) => formatMoney(Math.round(n), d.currency, d.locale).replace(/\u00a0/g, ' ')
  const remaining = Math.max(0, d.total - d.paid)
  const amounts = [
    { label: t.total, value: money(d.total) },
    ...(d.paid > 0 && remaining > 0 ? [{ label: t.paid, value: money(d.paid) }] : []),
    ...(remaining > 0 && (d.paid > 0 || d.cashAtBoarding)
      ? [{ label: d.paid > 0 ? t.rest : t.cash, value: money(remaining) }]
      : []),
  ]
  // Uzun tur adı karta sığsın.
  const titleSize = d.tourTitle.length > 60 ? 38 : 44
  const PAD = 56

  return new ImageResponse(
    (
      <div
        style={{
          width: W,
          height: H,
          display: 'flex',
          flexDirection: 'column',
          padding: `40px ${PAD}px 40px`,
          background: '#ffffff',
          fontFamily: SATORI_FONT_FAMILY,
        }}
      >
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} height={74} style={{ height: 74, alignSelf: 'flex-start' }} alt="" />
        ) : (
          <div style={{ fontSize: 40, fontWeight: 800, color: INK }}>Poseidon</div>
        )}

        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} width={W - PAD * 2} height={300} style={{ marginTop: 26, borderRadius: 28, objectFit: 'cover' }} alt="" />
        ) : null}

        <div style={{ marginTop: 28, fontSize: titleSize, fontWeight: 800, lineHeight: 1.2, letterSpacing: -0.8, color: PRIMARY }}>{d.tourTitle}</div>

        <div style={{ display: 'flex', marginTop: 24 }}>
          <div style={{ display: 'flex', width: '53%' }}>
            <Field label={t.date} value={d.dateLabel} size={38} />
          </div>
          <div style={{ display: 'flex', flex: 1, paddingLeft: 32, borderLeft: `2px solid ${LINE}` }}>
            <Field label={t.dep} value={d.time ?? '—'} size={38} />
          </div>
          <div style={{ display: 'flex', flex: 1, paddingLeft: 32, borderLeft: `2px solid ${LINE}` }}>
            <Field label={t.board} value={d.boardingTime ?? '—'} size={38} />
          </div>
        </div>

        {/* Biniş kartı */}
        <div style={{ display: 'flex', flex: 1, marginTop: 30, border: `2px solid ${LINE}`, borderRadius: 32 }}>
          <div style={{ display: 'flex', flex: 1, flexDirection: 'column', justifyContent: 'space-between', padding: '28px 32px' }}>
            <Field label={t.code} value={d.reservationCode} size={46} color={PRIMARY} />
            <Field label={t.pax} value={d.passengerName} />
            <Field label={t.guests} value={[d.guests, d.className].filter(Boolean).join(' · ')} />
            <Field label={t.meet} value={d.meetingPoint} size={d.meetingPoint.length > 44 ? 27 : 34} />
          </div>
          <div style={{ display: 'flex', position: 'relative', width: 0 }}>
            <div style={{ position: 'absolute', top: 24, bottom: 24, left: -2, width: 0, borderLeft: `4px dashed ${LINE}` }} />
            <div style={{ position: 'absolute', top: -20, left: -19, width: 38, height: 38, borderRadius: 19, background: '#ffffff', border: `2px solid ${LINE}` }} />
            <div style={{ position: 'absolute', bottom: -20, left: -19, width: 38, height: 38, borderRadius: 19, background: '#ffffff', border: `2px solid ${LINE}` }} />
            {/* Çentiklerin kart dışında kalan yarısı */}
            <div style={{ position: 'absolute', top: -24, left: -22, width: 44, height: 22, background: '#ffffff' }} />
            <div style={{ position: 'absolute', bottom: -24, left: -22, width: 44, height: 22, background: '#ffffff' }} />
          </div>
          <div style={{ display: 'flex', width: 372, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 30px' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} width={296} height={296} alt="" />
            <div style={{ display: 'flex', marginTop: 20, fontSize: 23, fontWeight: 500, lineHeight: 1.35, color: MUTED, textAlign: 'center', justifyContent: 'center' }}>{t.scan}</div>
          </div>
        </div>

        {/* Tutarlar */}
        <div style={{ display: 'flex', marginTop: 26 }}>
          {amounts.map((a, i) => (
            <div key={a.label} style={{ display: 'flex', flex: 1, ...(i ? { paddingLeft: 32, borderLeft: `2px solid ${LINE}` } : {}) }}>
              <Field label={a.label} value={a.value} />
            </div>
          ))}
        </div>
      </div>
    ),
    { width: W, height: H, fonts }
  )
}
