import {
  emailFeatures,
  emailIntro,
  emailMoney,
  emailRows,
  renderEmail,
} from '@/lib/emailLayout'
import type { SiteLocale } from '@/lib/i18n/config'
import { formatTicketDate } from '@/lib/voucher/formatTicketDate'

/** Ödeme onay e-postasındaki not. */
export const INVOICE_FOLLOWS: Record<SiteLocale, string> = {
  tr: 'Faturanız hazır olduğunda size ayrı bir e-posta ile gönderilecek.',
  en: 'We will send your invoice in a separate email once it is ready.',
  de: 'Ihre Rechnung erhalten Sie in einer separaten E-Mail, sobald sie fertig ist.',
  ru: 'Мы отправим счёт отдельным письмом, как только он будет готов.',
}

const COPY: Record<
  SiteLocale,
  {
    title: string
    hello: (name: string) => string
    text: (tour: string) => string
    no: string
    date: string
    amount: string
    booking: string
    attached: string
    attachedText: string
    why: string
  }
> = {
  tr: {
    title: 'Faturanız hazır',
    hello: (n) => `Merhaba ${n},`,
    text: (tour) => `${tour} rezervasyonunuz için kartla yaptığınız ödemenin faturasını ekte bulabilirsiniz.`,
    no: 'Fatura no',
    date: 'Fatura tarihi',
    amount: 'Fatura tutarı',
    booking: 'Rezervasyon no',
    attached: 'Faturanız ekte',
    attachedText: 'PDF dosyasını indirip saklayabilirsiniz. Fatura, kartınızdan çekilen tutar içindir.',
    why: 'Bu e-postayı, rezervasyonunuz için kartla ödeme yaptığınız için aldınız.',
  },
  en: {
    title: 'Your invoice is ready',
    hello: (n) => `Hello ${n},`,
    text: (tour) => `Attached is the invoice for the card payment you made for your ${tour} booking.`,
    no: 'Invoice no.',
    date: 'Invoice date',
    amount: 'Invoice amount',
    booking: 'Booking no.',
    attached: 'Your invoice is attached',
    attachedText: 'You can download and keep the PDF file. The invoice covers the amount charged to your card.',
    why: 'You received this email because you paid for your booking by card.',
  },
  de: {
    title: 'Ihre Rechnung ist fertig',
    hello: (n) => `Hallo ${n},`,
    text: (tour) => `im Anhang finden Sie die Rechnung zu Ihrer Kartenzahlung für die Buchung „${tour}“.`,
    no: 'Rechnungsnr.',
    date: 'Rechnungsdatum',
    amount: 'Rechnungsbetrag',
    booking: 'Buchungsnr.',
    attached: 'Rechnung im Anhang',
    attachedText: 'Sie können die PDF-Datei herunterladen und aufbewahren. Die Rechnung gilt für den von Ihrer Karte abgebuchten Betrag.',
    why: 'Sie erhalten diese E-Mail, weil Sie Ihre Buchung per Karte bezahlt haben.',
  },
  ru: {
    title: 'Ваш счёт готов',
    hello: (n) => `Здравствуйте, ${n}!`,
    text: (tour) => `Во вложении счёт за оплату картой по бронированию «${tour}».`,
    no: 'Номер счёта',
    date: 'Дата счёта',
    amount: 'Сумма счёта',
    booking: 'Номер бронирования',
    attached: 'Счёт во вложении',
    attachedText: 'Вы можете скачать и сохранить файл PDF. Счёт выставлен на сумму, списанную с вашей карты.',
    why: 'Вы получили это письмо, потому что оплатили бронирование картой.',
  },
}

/** Resmi faturanın (PDF ekli) müşteri e-postası. */
export function buildInvoiceEmail(o: {
  locale: SiteLocale
  firstName: string
  tourTitle: string
  invoiceNo: string | null
  /** YYYY-MM-DD */
  date: string
  amount: number
  currency: string
  bookingCode: string
}): { subject: string; html: string; text: string } {
  const t = COPY[o.locale]
  const tour = o.tourTitle.replace(/\s+/g, ' ').trim()
  const rows = [
    { icon: 'receipt' as const, label: t.no, value: o.invoiceNo ?? '' },
    { icon: 'calendar' as const, label: t.date, value: formatTicketDate(o.date, o.locale) },
    { icon: 'hash' as const, label: t.booking, value: o.bookingCode },
    { icon: 'card' as const, label: t.amount, value: emailMoney(o.amount, o.currency, o.locale), strong: true },
  ]
  const hello = t.hello(o.firstName)
  return {
    subject: `${t.title} – ${tour}`,
    html: renderEmail({
      locale: o.locale,
      title: t.title,
      preheader: [o.invoiceNo, emailMoney(o.amount, o.currency, o.locale)].filter(Boolean).join(' · '),
      footNote: t.why,
      sections: [
        emailIntro({ icon: 'receipt', title: t.title, hello, text: t.text(tour) }),
        emailRows(rows),
        emailFeatures([{ icon: 'mail', title: t.attached, text: t.attachedText }]),
      ],
    }),
    text: [hello, t.text(tour), rows.filter((r) => r.value).map((r) => `${r.label}: ${r.value}`).join('\n'), t.attachedText].join('\n\n'),
  }
}
