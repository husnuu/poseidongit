/**
 * Ödeme linki e-postası (müşteriye). Saf modül: verilen bilgiden konu + HTML üretir,
 * hiçbir yere bağlanmaz; gönderim lib/email.ts içindedir.
 *
 * E-posta istemcileri için: tablo düzeni, satır içi stil, PNG logo (Gmail SVG göstermez),
 * buton tablo hücresiyle (Outlook), küçük ekranda tek sütun.
 */
import { emailIcon, type EmailIconName } from '@/lib/emailIcons'
import type { SiteLocale } from '@/lib/i18n/config'
import { formatLinkDate, formatLinkDateTime, formatLinkMoney } from '@/lib/paymentLinks/format'

export type PaymentLinkEmailInput = {
  locale: SiteLocale
  url: string
  firstName: string
  tourTitle: string
  date: string
  time?: string | null
  className?: string | null
  /** First Class locaları (L1…); yoksa satır çıkmaz. */
  locas?: string[] | null
  /** "2 yetişkin, 1 çocuk" — müşterinin dilinde hazır metin. */
  guestsLine?: string | null
  totalPrice: number
  amountDue: number
  currency: string
  heroImageUrl?: string | null
  logoUrl?: string | null
  siteName: string
  supportPhone: string
  supportEmail: string
  address?: string | null
  privacyUrl: string
  refundUrl: string
  year: number
}

type Copy = {
  subject: (tour: string, dayMonth: string) => string
  preheader: (due: string, when: string) => string
  status: string
  title: string
  hello: (name: string) => string
  intro: string
  dueNow: string
  due: string
  dueSub: (total: string, remaining: string) => string
  cta: string
  secure: string
  summaryTitle: string
  tour: string
  date: string
  classLabel: string
  locas: string
  guests: string
  total: string
  remaining: string
  notesTitle: string
  noteSeat: string
  noteTicket: string
  fallback: string
  helpTitle: string
  helpBody: string
  privacy: string
  refund: string
  footerWhy: string
}

const COPY: Record<SiteLocale, Copy> = {
  tr: {
    subject: (tour, d) => `Ödeme bağlantınız – ${tour}${d ? `, ${d}` : ''}`,
    preheader: (due, when) => `${due} tutarındaki ödemenizi tamamlayın${when ? ` · ${when}` : ''}`,
    status: 'Ödeme bekleniyor',
    title: 'Rezervasyonunuz ödemenizi bekliyor',
    hello: (n) => (n ? `Merhaba ${n},` : 'Merhaba,'),
    intro: 'Rezervasyonunuzu oluşturduk. Bilgilerinizi kontrol edip ödemenizi aşağıdaki butondan güvenle tamamlayabilirsiniz.',
    dueNow: 'Şimdi ödenecek tutar',
    due: 'Ödenecek tutar',
    dueSub: (total, rem) => `Toplam ${total} · kalan ${rem} tur günü ödenir`,
    cta: 'Ödemeyi tamamla',
    secure: 'Kart bilgileriniz yalnızca bankanızın 3D Secure ödeme sayfasında girilir.',
    summaryTitle: 'Rezervasyon özeti',
    tour: 'Tur',
    date: 'Tarih',
    classLabel: 'Sınıf',
    locas: 'Loca',
    guests: 'Kişi sayısı',
    total: 'Toplam tutar',
    remaining: 'Tur günü ödenecek',
    notesTitle: 'Bilmeniz gerekenler',
    noteSeat: 'Yeriniz, ödeme tamamlandığında kesinleşir.',
    noteTicket: 'Ödemeniz onaylanınca biletiniz bu e-posta adresine gönderilir.',
    fallback: 'Buton açılmıyorsa bu bağlantıyı tarayıcınıza yapıştırın:',
    helpTitle: 'Sorunuz mu var?',
    helpBody: 'Bize telefon, WhatsApp veya e-posta ile ulaşabilirsiniz.',
    privacy: 'Gizlilik',
    refund: 'İptal ve iade',
    footerWhy: 'Bu e-posta, adınıza oluşturulan rezervasyonun ödemesi için gönderildi. Rezervasyon size ait değilse bu e-postayı dikkate almayın.',
  },
  en: {
    subject: (tour, d) => `Your payment link – ${tour}${d ? `, ${d}` : ''}`,
    preheader: (due, when) => `Complete your payment of ${due}${when ? ` · ${when}` : ''}`,
    status: 'Payment pending',
    title: 'Your booking is waiting for payment',
    hello: (n) => (n ? `Hello ${n},` : 'Hello,'),
    intro: 'We have prepared your booking. Please check the details and complete your payment securely using the button below.',
    dueNow: 'Amount to pay now',
    due: 'Amount to pay',
    dueSub: (total, rem) => `Total ${total} · the remaining ${rem} is paid on the tour day`,
    cta: 'Complete payment',
    secure: 'Your card details are entered only on your bank’s 3D Secure payment page.',
    summaryTitle: 'Booking summary',
    tour: 'Tour',
    date: 'Date',
    classLabel: 'Class',
    locas: 'Loge',
    guests: 'Guests',
    total: 'Total',
    remaining: 'Due on the tour day',
    notesTitle: 'Good to know',
    noteSeat: 'Your place is confirmed once the payment is completed.',
    noteTicket: 'Your ticket is sent to this email address as soon as the payment is approved.',
    fallback: 'If the button does not work, paste this link into your browser:',
    helpTitle: 'Any questions?',
    helpBody: 'You can reach us by phone, WhatsApp or email.',
    privacy: 'Privacy',
    refund: 'Cancellation and refunds',
    footerWhy: 'This email was sent for the payment of a booking made in your name. If the booking is not yours, please ignore this email.',
  },
  de: {
    subject: (tour, d) => `Ihr Zahlungslink – ${tour}${d ? `, ${d}` : ''}`,
    preheader: (due, when) => `Schließen Sie Ihre Zahlung über ${due} ab${when ? ` · ${when}` : ''}`,
    status: 'Zahlung ausstehend',
    title: 'Ihre Buchung wartet auf die Zahlung',
    hello: (n) => (n ? `Hallo ${n},` : 'Hallo,'),
    intro: 'Wir haben Ihre Buchung vorbereitet. Bitte prüfen Sie die Angaben und schließen Sie die Zahlung sicher über die Schaltfläche unten ab.',
    dueNow: 'Jetzt zu zahlen',
    due: 'Zu zahlender Betrag',
    dueSub: (total, rem) => `Gesamt ${total} · der Restbetrag von ${rem} wird am Tourtag bezahlt`,
    cta: 'Zahlung abschließen',
    secure: 'Ihre Kartendaten geben Sie ausschließlich auf der 3D-Secure-Zahlungsseite Ihrer Bank ein.',
    summaryTitle: 'Buchungsübersicht',
    tour: 'Tour',
    date: 'Datum',
    classLabel: 'Klasse',
    locas: 'Loge',
    guests: 'Gäste',
    total: 'Gesamtbetrag',
    remaining: 'Am Tourtag zu zahlen',
    notesTitle: 'Gut zu wissen',
    noteSeat: 'Ihr Platz ist bestätigt, sobald die Zahlung abgeschlossen ist.',
    noteTicket: 'Ihr Ticket wird an diese E-Mail-Adresse gesendet, sobald die Zahlung bestätigt ist.',
    fallback: 'Falls die Schaltfläche nicht funktioniert, kopieren Sie diesen Link in Ihren Browser:',
    helpTitle: 'Haben Sie Fragen?',
    helpBody: 'Sie erreichen uns per Telefon, WhatsApp oder E-Mail.',
    privacy: 'Datenschutz',
    refund: 'Stornierung und Erstattung',
    footerWhy: 'Diese E-Mail wurde für die Zahlung einer auf Ihren Namen erstellten Buchung gesendet. Falls die Buchung nicht von Ihnen stammt, ignorieren Sie diese E-Mail bitte.',
  },
  ru: {
    subject: (tour, d) => `Ссылка для оплаты – ${tour}${d ? `, ${d}` : ''}`,
    preheader: (due, when) => `Завершите оплату на сумму ${due}${when ? ` · ${when}` : ''}`,
    status: 'Ожидается оплата',
    title: 'Ваше бронирование ожидает оплаты',
    hello: (n) => (n ? `Здравствуйте, ${n}!` : 'Здравствуйте!'),
    intro: 'Мы оформили ваше бронирование. Проверьте, пожалуйста, данные и безопасно завершите оплату с помощью кнопки ниже.',
    dueNow: 'К оплате сейчас',
    due: 'К оплате',
    dueSub: (total, rem) => `Итого ${total} · остаток ${rem} оплачивается в день тура`,
    cta: 'Оплатить',
    secure: 'Данные карты вводятся только на платёжной странице 3D Secure вашего банка.',
    summaryTitle: 'Детали бронирования',
    tour: 'Тур',
    date: 'Дата',
    classLabel: 'Класс',
    locas: 'Ложа',
    guests: 'Гости',
    total: 'Итого',
    remaining: 'К оплате в день тура',
    notesTitle: 'Важно знать',
    noteSeat: 'Место закрепляется за вами после завершения оплаты.',
    noteTicket: 'Билет будет отправлен на этот адрес электронной почты сразу после подтверждения оплаты.',
    fallback: 'Если кнопка не работает, скопируйте эту ссылку в браузер:',
    helpTitle: 'Остались вопросы?',
    helpBody: 'Свяжитесь с нами по телефону, в WhatsApp или по электронной почте.',
    privacy: 'Конфиденциальность',
    refund: 'Отмена и возврат',
    footerWhy: 'Это письмо отправлено для оплаты бронирования, оформленного на ваше имя. Если бронирование не ваше, просто проигнорируйте это письмо.',
  },
}

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif"
const BRAND = '#2168b8'
const INK = '#131719'
const BODY = '#475569'
const MUTED = '#64748b'
const LINE = '#e8ecf1'
const PAGE = '#f2f4f7'

export function buildPaymentLinkEmail(input: PaymentLinkEmailInput): { subject: string; html: string; preheader: string } {
  const loc = input.locale
  const t = COPY[loc] ?? COPY.tr
  const currency = input.currency || 'TRY'
  const tourTitle = input.tourTitle.replace(/\s+/g, ' ').trim()
  const when = formatLinkDateTime(input.date, input.time, loc)
  const dayMonth = input.date ? formatLinkDate(input.date, loc, { weekday: false, year: false }) : ''
  const remainingRaw = Math.round((input.totalPrice - input.amountDue) * 100) / 100
  const hasRemaining = remainingRaw > 0
  const due = formatLinkMoney(input.amountDue, loc, currency)
  const total = formatLinkMoney(input.totalPrice, loc, currency)
  const remaining = hasRemaining ? formatLinkMoney(remainingRaw, loc, currency) : ''
  const className = String(input.className ?? '').replace(/\s+/g, ' ').trim()
  const locas = (input.locas ?? []).map((l) => String(l).trim()).filter(Boolean)
  const guests = String(input.guestsLine ?? '').trim()
  const url = input.url
  const siteName = input.siteName.trim() || 'Poseidon'
  const phoneDigits = input.supportPhone.replace(/[^\d+]/g, '')
  const whatsappDigits = phoneDigits.replace(/\D/g, '')

  const subject = t.subject(tourTitle, dayMonth)
  const preheader = t.preheader(due, when)

  const row = (icon: EmailIconName, label: string, value: string, opts: { first?: boolean; strong?: boolean } = {}) => `
          <tr>
            <td width="30" style="width:30px;padding:12px 0;${opts.first ? '' : `border-top:1px solid ${LINE};`}line-height:21px;font-size:14px;vertical-align:top;">${emailIcon(icon, 18)}</td>
            <td style="padding:12px 0;${opts.first ? '' : `border-top:1px solid ${LINE};`}font-family:${FONT};font-size:14px;line-height:1.5;color:${MUTED};vertical-align:top;width:34%;">${esc(label)}</td>
            <td style="padding:12px 0 12px 12px;${opts.first ? '' : `border-top:1px solid ${LINE};`}font-family:${FONT};font-size:14px;line-height:1.5;color:${INK};font-weight:${opts.strong ? '700' : '600'};text-align:right;vertical-align:top;">${esc(value)}</td>
          </tr>`

  const summaryRows = [
    tourTitle ? ['boat', t.tour, tourTitle] : null,
    when ? ['calendar', t.date, when] : null,
    className ? ['class', t.classLabel, className] : null,
    locas.length > 0 ? ['ticket', t.locas, locas.join(', ')] : null,
    guests ? ['users', t.guests, guests] : null,
    ['wallet', t.total, total],
    hasRemaining ? ['receipt', t.remaining, remaining] : null,
  ].filter(Boolean) as Array<[EmailIconName, string, string]>

  // Kalan tutar üstteki tutar kutusunda ve özet tablosunda yazıyor; burada tekrar edilmez.
  const notes: Array<[EmailIconName, string]> = [
    ['shield', t.noteSeat],
    ['mail', t.noteTicket],
  ]
  const note = ([icon, text]: [EmailIconName, string]) => `
          <tr>
            <td width="30" style="width:30px;padding:5px 0;font-size:14px;line-height:22px;vertical-align:top;">${emailIcon(icon, 18)}</td>
            <td style="padding:5px 0;font-family:${FONT};font-size:14px;line-height:1.6;color:${BODY};vertical-align:top;">${esc(text)}</td>
          </tr>`

  const contact = (icon: EmailIconName, href: string, text: string) =>
    `<td class="pl-contact" style="padding:0 22px 0 0;font-family:${FONT};font-size:14px;line-height:22px;font-weight:600;white-space:nowrap;"><a href="${esc(href)}" target="_blank" style="color:${INK};text-decoration:none;">${emailIcon(icon, 18)}&nbsp; ${esc(text)}</a></td>`

  // Logo PNG'si beyaz zeminlidir: Gmail koyu modda zemini karartsa da logo okunur kalır.
  const logo = input.logoUrl?.trim()
    ? `<img src="${esc(input.logoUrl.trim())}" width="164" alt="${esc(siteName)}" style="display:inline-block;width:164px;max-width:164px;height:auto;border:0;outline:none;text-decoration:none;" />`
    : `<span style="font-family:${FONT};font-size:20px;line-height:1.3;font-weight:800;letter-spacing:-0.01em;color:${INK};">${esc(siteName)}</span>`

  const hero = input.heroImageUrl?.trim()
    ? `
      <tr><td style="padding:0;font-size:0;line-height:0;">
        <img src="${esc(input.heroImageUrl.trim())}" width="600" alt="${esc(tourTitle)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none;" />
      </td></tr>`
    : ''

  const html = `<!DOCTYPE html>
<html lang="${loc}" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${esc(subject)}</title>
  <style>
    @media only screen and (max-width:620px) {
      .pl-pad { padding-left:22px !important; padding-right:22px !important; }
      .pl-title { font-size:22px !important; }
      .pl-amount { font-size:30px !important; }
      .pl-panel { padding:20px 18px !important; }
      .pl-contact { display:block !important; padding:5px 0 !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:${PAGE};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${PAGE};mso-hide:all;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAGE}" style="background:${PAGE};">
<tr><td align="center" style="padding:32px 12px 40px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">

    <tr><td bgcolor="#ffffff" style="background:#ffffff;border:1px solid #e3e8ef;border-radius:14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr><td align="center" style="padding:${input.logoUrl?.trim() ? '10px 24px' : '22px 24px'};${input.heroImageUrl?.trim() ? '' : `border-bottom:1px solid ${LINE};`}">${logo}</td></tr>
${hero}
      <tr><td class="pl-pad" style="padding:30px 36px 0;">
        <span style="display:inline-block;background:#fff4e2;color:#8a5300;font-family:${FONT};font-size:12px;font-weight:700;line-height:1;padding:7px 11px;border-radius:999px;">${esc(t.status)}</span>
        <h1 class="pl-title" style="margin:16px 0 0;font-family:${FONT};font-size:25px;line-height:1.3;font-weight:800;letter-spacing:-0.02em;color:${INK};">${esc(t.title)}</h1>
        <p style="margin:14px 0 0;font-family:${FONT};font-size:15px;line-height:1.65;color:${BODY};"><strong style="color:${INK};font-weight:700;">${esc(t.hello(input.firstName.trim()))}</strong><br>${esc(t.intro)}</p>
      </td></tr>

      <tr><td class="pl-pad" style="padding:24px 36px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f8fd" style="background:#f4f8fd;border:1px solid #dbe7f5;border-radius:12px;">
          <tr><td class="pl-panel" align="center" style="padding:24px 26px;">
            <p style="margin:0;font-family:${FONT};font-size:13px;line-height:1.4;font-weight:600;color:${MUTED};">${esc(hasRemaining ? t.dueNow : t.due)}</p>
            <p class="pl-amount" style="margin:6px 0 0;font-family:${FONT};font-size:36px;line-height:1.15;font-weight:800;letter-spacing:-0.02em;color:${INK};">${esc(due)}</p>
            ${hasRemaining ? `<p style="margin:8px 0 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${MUTED};">${esc(t.dueSub(total, remaining))}</p>` : ''}
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;">
              <tr><td align="center" bgcolor="${BRAND}" style="background:${BRAND};border-radius:10px;">
                <a href="${esc(url)}" target="_blank" style="display:block;padding:15px 24px;font-family:${FONT};font-size:16px;line-height:1.25;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">${esc(t.cta)}</a>
              </td></tr>
            </table>
            <p style="margin:14px 0 0;font-family:${FONT};font-size:12px;line-height:1.55;color:${MUTED};">${emailIcon('lock', 13)}&nbsp; ${esc(t.secure)}</p>
          </td></tr>
        </table>
      </td></tr>

      <tr><td class="pl-pad" style="padding:30px 36px 0;">
        <p style="margin:0 0 6px;font-family:${FONT};font-size:15px;line-height:1.4;font-weight:700;color:${INK};">${esc(t.summaryTitle)}</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${summaryRows
          .map(([icon, label, value], i) => row(icon, label, value, { first: i === 0, strong: label === t.total }))
          .join('')}
        </table>
      </td></tr>

      <tr><td class="pl-pad" style="padding:26px 36px 0;">
        <p style="margin:0 0 8px;font-family:${FONT};font-size:15px;line-height:1.4;font-weight:700;color:${INK};">${esc(t.notesTitle)}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">${notes.map(note).join('')}
        </table>
      </td></tr>

      <tr><td class="pl-pad" style="padding:22px 36px 0;">
        <p style="margin:0;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED};">${esc(t.fallback)}<br><a href="${esc(url)}" target="_blank" style="color:${BRAND};text-decoration:underline;word-break:break-all;">${esc(url)}</a></p>
      </td></tr>

      <tr><td class="pl-pad" style="padding:28px 36px 30px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${LINE};">
          <tr><td style="padding:22px 0 0;">
            <p style="margin:0;font-family:${FONT};font-size:15px;line-height:1.4;font-weight:700;color:${INK};">${esc(t.helpTitle)}</p>
            <p style="margin:6px 0 0;font-family:${FONT};font-size:14px;line-height:1.6;color:${BODY};">${esc(t.helpBody)}</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;"><tr>
              ${contact('phone', `tel:${phoneDigits}`, input.supportPhone)}
              ${contact('whatsapp', `https://wa.me/${whatsappDigits}`, 'WhatsApp')}
              ${contact('mail', `mailto:${input.supportEmail}`, input.supportEmail)}
            </tr></table>
          </td></tr>
        </table>
      </td></tr>

      </table>
    </td></tr>

    <tr><td align="center" class="pl-pad" style="padding:22px 24px 0;">
      <p style="margin:0;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED};">${esc(t.footerWhy)}</p>
      <p style="margin:12px 0 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED};">
        &copy; ${input.year} ${esc(siteName)}${input.address?.trim() ? ` &nbsp;·&nbsp; ${esc(input.address.trim())}` : ''}
      </p>
      <p style="margin:6px 0 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED};">
        <a href="${esc(input.privacyUrl)}" target="_blank" style="color:${MUTED};text-decoration:underline;">${esc(t.privacy)}</a>
        &nbsp;·&nbsp;
        <a href="${esc(input.refundUrl)}" target="_blank" style="color:${MUTED};text-decoration:underline;">${esc(t.refund)}</a>
      </p>
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`

  return { subject, html, preheader }
}
