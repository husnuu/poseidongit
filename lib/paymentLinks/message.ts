/**
 * Ödeme linki — müşteriye WhatsApp / mesajla gönderilecek metin (müşterinin dilinde).
 * *yıldız* arası WhatsApp'ta kalın görünür; e-postanın düz metin sürümünde yıldızlar atılır.
 */
import type { SiteLocale } from '@/lib/i18n/config'
import { paymentLinkPageCopy } from '@/lib/i18n/bookingFlowLocale'
import { formatLinkDateTime, formatLinkMoney } from '@/lib/paymentLinks/format'

export type PaymentLinkMessageInput = {
  locale: SiteLocale
  firstName: string
  tourTitle: string
  date: string
  time?: string | null
  className?: string | null
  counts?: { adult: number; child: number; infant: number } | null
  url: string
  amountDue: number
  totalPrice: number
  currency?: string
  /** Verilirse (e-postanın düz metin sürümü) "buradan yazın" yerine bu telefon yazılır. */
  contactPhone?: string | null
}

type MessageCopy = {
  hello: (name: string) => string
  intro: string
  date: string
  classLabel: string
  guests: string
  total: string
  /** Kalan tutar varken ("şimdi ödenecek") ve yokken ("ödenecek") başlık. */
  dueNow: string
  due: string
  remaining: (amount: string) => string
  link: string
  /** Ödeme ve bilet cümlesi. */
  outro: string
  /** Soru için: sohbet kanalında "buradan yazın", e-postada (noreply adresi) telefon numarası. */
  askChat: string
  askEmail: (phone: string) => string
  signature: string
}

const COPY: Record<SiteLocale, MessageCopy> = {
  tr: {
    hello: (n) => (n ? `Merhaba ${n},` : 'Merhaba,'),
    intro: 'Rezervasyonunuzu oluşturduk. Bilgilerinizi kontrol edip ödemenizi aşağıdaki bağlantıdan güvenle tamamlayabilirsiniz.',
    date: 'Tarih',
    classLabel: 'Sınıf',
    guests: 'Kişi',
    total: 'Toplam',
    dueNow: 'Şimdi ödenecek tutar',
    due: 'Ödenecek tutar',
    remaining: (a) => `Kalan ${a} tur günü kapıda nakit ödenir.`,
    link: 'Ödeme bağlantısı:',
    outro: 'Ödeme, bankanızın 3D Secure sayfasında alınır; tamamlandığında biletiniz hemen hazır olur.',
    askChat: 'Sorunuz olursa buradan yazabilirsiniz.',
    askEmail: (p) => `Sorunuz olursa bize ${p} numarasından ulaşabilirsiniz.`,
    signature: 'Poseidon Tekne Turları',
  },
  en: {
    hello: (n) => (n ? `Hello ${n},` : 'Hello,'),
    intro: 'Your booking is ready. Please check the details below and complete your payment securely using the link.',
    date: 'Date',
    classLabel: 'Class',
    guests: 'Guests',
    total: 'Total',
    dueNow: 'Amount to pay now',
    due: 'Amount to pay',
    remaining: (a) => `The remaining ${a} is paid in cash at boarding on the day of the tour.`,
    link: 'Payment link:',
    outro: 'Payment is taken on your bank’s 3D Secure page, and your ticket is issued as soon as it is completed.',
    askChat: 'If you have any questions, just reply here.',
    askEmail: (p) => `If you have any questions, call or message us on ${p}.`,
    signature: 'Poseidon – Çeşme',
  },
  de: {
    hello: (n) => (n ? `Hallo ${n},` : 'Hallo,'),
    intro: 'Ihre Buchung ist vorbereitet. Bitte prüfen Sie die Angaben und schließen Sie die Zahlung sicher über den folgenden Link ab.',
    date: 'Datum',
    classLabel: 'Klasse',
    guests: 'Gäste',
    total: 'Gesamtbetrag',
    dueNow: 'Jetzt zu zahlen',
    due: 'Zu zahlender Betrag',
    remaining: (a) => `Der Restbetrag von ${a} wird am Tourtag bar beim Einstieg bezahlt.`,
    link: 'Zahlungslink:',
    outro: 'Die Zahlung erfolgt über die 3D-Secure-Seite Ihrer Bank; direkt danach erhalten Sie Ihr Ticket.',
    askChat: 'Bei Fragen antworten Sie einfach auf diese Nachricht.',
    askEmail: (p) => `Bei Fragen erreichen Sie uns unter ${p}.`,
    signature: 'Poseidon – Çeşme',
  },
  ru: {
    hello: (n) => (n ? `Здравствуйте, ${n}!` : 'Здравствуйте!'),
    intro: 'Ваше бронирование оформлено. Проверьте, пожалуйста, данные и безопасно оплатите по ссылке ниже.',
    date: 'Дата',
    classLabel: 'Класс',
    guests: 'Гости',
    total: 'Итого',
    dueNow: 'К оплате сейчас',
    due: 'К оплате',
    remaining: (a) => `Остаток ${a} оплачивается наличными при посадке в день тура.`,
    link: 'Ссылка для оплаты:',
    outro: 'Оплата проходит на странице 3D Secure вашего банка; сразу после оплаты вы получите билет.',
    askChat: 'Если есть вопросы, напишите нам сюда.',
    askEmail: (p) => `Если есть вопросы, свяжитесь с нами по номеру ${p}.`,
    signature: 'Poseidon – Çeşme',
  },
}

export function buildPaymentLinkMessage(input: PaymentLinkMessageInput): string {
  const { locale, url } = input
  const t = COPY[locale] ?? COPY.tr
  const currency = input.currency || 'TRY'
  const name = input.firstName.trim()
  const title = input.tourTitle.replace(/\s+/g, ' ').replace(/\*/g, '').trim()
  const when = formatLinkDateTime(input.date, input.time, locale)
  const className = String(input.className ?? '').replace(/\s+/g, ' ').trim()
  const guests = input.counts ? paymentLinkPageCopy(locale).guestsLine(input.counts) : ''
  const remaining = Math.round((input.totalPrice - input.amountDue) * 100) / 100
  const hasRemaining = remaining > 0
  const due = formatLinkMoney(input.amountDue, locale, currency)

  const details = [
    title && `*${title}*`,
    when && `${t.date}: ${when}`,
    className && `${t.classLabel}: ${className}`,
    guests && `${t.guests}: ${guests}`,
    hasRemaining && `${t.total}: ${formatLinkMoney(input.totalPrice, locale, currency)}`,
  ].filter(Boolean) as string[]

  const blocks: string[][] = [
    [t.hello(name)],
    [t.intro],
    details,
    [
      `*${hasRemaining ? t.dueNow : t.due}: ${due}*`,
      ...(hasRemaining ? [t.remaining(formatLinkMoney(remaining, locale, currency))] : []),
    ],
    [t.link, url],
    [`${t.outro} ${input.contactPhone?.trim() ? t.askEmail(input.contactPhone.trim()) : t.askChat}`],
    [t.signature],
  ]
  return blocks
    .filter((b) => b.length > 0)
    .map((b) => b.join('\n'))
    .join('\n\n')
}

/** WhatsApp kalın işaretlerini atar (e-postanın düz metin sürümü için). */
export function stripMessageMarkup(message: string): string {
  return message.replace(/\*([^*\n]+)\*/g, '$1')
}
