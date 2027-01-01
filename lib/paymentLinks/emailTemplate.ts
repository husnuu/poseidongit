/**
 * Ödeme linki e-postası (müşteriye). Saf modül: verilen bilgiden konu + HTML üretir,
 * hiçbir yere bağlanmaz; gönderim lib/email.ts, düzen lib/emailLayout.ts içindedir.
 */
import {
  emailAmount,
  emailFeatures,
  emailHeading,
  emailIntro,
  emailMoney,
  emailPhoto,
  emailRows,
  emailSmall,
  esc,
  gap,
  renderEmail,
} from '@/lib/emailLayout'
import type { SiteLocale } from '@/lib/i18n/config'
import { formatLinkDate, formatLinkDateTime } from '@/lib/paymentLinks/format'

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
    dueSub: (total, rem) => `Toplam ${total} · kalan ${rem} tur günü kapıda nakit ödenir`,
    cta: 'Ödemeyi tamamla',
    secure: 'Kart bilgileriniz yalnızca bankanızın 3D Secure ödeme sayfasında girilir.',
    summaryTitle: 'Rezervasyon özeti',
    tour: 'Tur',
    date: 'Tarih',
    classLabel: 'Sınıf',
    locas: 'Loca',
    guests: 'Kişi sayısı',
    total: 'Toplam tutar',
    remaining: 'Kapıda nakit ödenecek',
    notesTitle: 'Bilmeniz gerekenler',
    noteSeat: 'Yeriniz, ödeme tamamlandığında kesinleşir.',
    noteTicket: 'Ödemeniz onaylanınca biletiniz bu e-posta adresine gönderilir.',
    fallback: 'Buton açılmıyorsa bu bağlantıyı tarayıcınıza yapıştırın:',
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
    dueSub: (total, rem) => `Total ${total} · the remaining ${rem} is paid in cash at boarding`,
    cta: 'Complete payment',
    secure: 'Your card details are entered only on your bank’s 3D Secure payment page.',
    summaryTitle: 'Booking summary',
    tour: 'Tour',
    date: 'Date',
    classLabel: 'Class',
    locas: 'Loge',
    guests: 'Guests',
    total: 'Total',
    remaining: 'Cash due at boarding',
    notesTitle: 'Good to know',
    noteSeat: 'Your place is confirmed once the payment is completed.',
    noteTicket: 'Your ticket is sent to this email address as soon as the payment is approved.',
    fallback: 'If the button does not work, paste this link into your browser:',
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
    dueSub: (total, rem) => `Gesamt ${total} · der Restbetrag von ${rem} wird am Tourtag bar beim Einstieg bezahlt`,
    cta: 'Zahlung abschließen',
    secure: 'Ihre Kartendaten geben Sie ausschließlich auf der 3D-Secure-Zahlungsseite Ihrer Bank ein.',
    summaryTitle: 'Buchungsübersicht',
    tour: 'Tour',
    date: 'Datum',
    classLabel: 'Klasse',
    locas: 'Loge',
    guests: 'Gäste',
    total: 'Gesamtbetrag',
    remaining: 'Bar beim Einstieg zu zahlen',
    notesTitle: 'Gut zu wissen',
    noteSeat: 'Ihr Platz ist bestätigt, sobald die Zahlung abgeschlossen ist.',
    noteTicket: 'Ihr Ticket wird an diese E-Mail-Adresse gesendet, sobald die Zahlung bestätigt ist.',
    fallback: 'Falls die Schaltfläche nicht funktioniert, kopieren Sie diesen Link in Ihren Browser:',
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
    dueSub: (total, rem) => `Итого ${total} · остаток ${rem} оплачивается наличными при посадке`,
    cta: 'Оплатить',
    secure: 'Данные карты вводятся только на платёжной странице 3D Secure вашего банка.',
    summaryTitle: 'Детали бронирования',
    tour: 'Тур',
    date: 'Дата',
    classLabel: 'Класс',
    locas: 'Ложа',
    guests: 'Гости',
    total: 'Итого',
    remaining: 'Наличными при посадке',
    notesTitle: 'Важно знать',
    noteSeat: 'Место закрепляется за вами после завершения оплаты.',
    noteTicket: 'Билет будет отправлен на этот адрес электронной почты сразу после подтверждения оплаты.',
    fallback: 'Если кнопка не работает, скопируйте эту ссылку в браузер:',
    footerWhy: 'Это письмо отправлено для оплаты бронирования, оформленного на ваше имя. Если бронирование не ваше, просто проигнорируйте это письмо.',
  },
}

export function buildPaymentLinkEmail(input: PaymentLinkEmailInput): { subject: string; html: string; preheader: string } {
  const loc = input.locale
  const t = COPY[loc] ?? COPY.tr
  const currency = input.currency || 'TRY'
  const tourTitle = input.tourTitle.replace(/\s+/g, ' ').trim()
  const when = formatLinkDateTime(input.date, input.time, loc)
  const dayMonth = input.date ? formatLinkDate(input.date, loc, { weekday: false, year: false }) : ''
  const remainingRaw = Math.round((input.totalPrice - input.amountDue) * 100) / 100
  const hasRemaining = remainingRaw > 0
  const due = emailMoney(input.amountDue, currency, loc)
  const total = emailMoney(input.totalPrice, currency, loc)
  const remaining = hasRemaining ? emailMoney(remainingRaw, currency, loc) : ''
  const className = String(input.className ?? '').replace(/\s+/g, ' ').trim()
  const locas = (input.locas ?? []).map((l) => String(l).trim()).filter(Boolean)
  const guests = String(input.guestsLine ?? '').trim()

  const subject = t.subject(tourTitle, dayMonth)
  const preheader = t.preheader(due, when)
  const hero = input.heroImageUrl?.trim()

  const html = renderEmail({
    locale: loc,
    title: subject,
    preheader,
    footNote: t.footerWhy,
    sections: [
      emailIntro({ status: t.status, title: t.title, hello: t.hello(input.firstName.trim()), text: t.intro }) +
        gap(24) +
        emailAmount({
          label: hasRemaining ? t.dueNow : t.due,
          amount: due,
          sub: hasRemaining ? t.dueSub(total, remaining) : undefined,
          buttonLabel: t.cta,
          href: input.url,
          secure: t.secure,
        }),
      (hero ? emailPhoto(hero, tourTitle) + gap(28) : '') +
        emailHeading(t.summaryTitle, loc) +
        emailRows([
          { icon: 'boat', label: t.tour, value: tourTitle },
          { icon: 'calendar', label: t.date, value: when },
          { icon: 'class', label: t.classLabel, value: className },
          { icon: 'ticket', label: t.locas, value: locas.join(', ') },
          { icon: 'users', label: t.guests, value: guests },
          hasRemaining && { icon: 'receipt', label: t.remaining, value: remaining },
          { icon: 'wallet', label: t.total, value: total, strong: true },
        ]),
      // Kalan tutar üstteki kutuda ve özette yazıyor; burada tekrar edilmez.
      emailHeading(t.notesTitle, loc) +
        emailFeatures([
          { icon: 'shield', text: t.noteSeat },
          { icon: 'mail', text: t.noteTicket },
        ]) +
        gap(20) +
        emailSmall(
          `${esc(t.fallback)}<br><a href="${esc(input.url)}" target="_blank" style="color:#2168b8;text-decoration:underline;word-break:break-all;">${esc(input.url)}</a>`
        ),
    ],
  })

  return { subject, html, preheader }
}
