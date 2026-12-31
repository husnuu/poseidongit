import type { PortableTextBlock } from '@portabletext/react'
import { portableTextToPlainText } from '@/lib/seo'
import type { SiteLocale } from '@/lib/i18n/config'
import type { YachtRentalDocument } from '@/lib/yachtTypes'

/**
 * Sanity'de "Kiralama öncesi bilgiler" / "Sıkça sorulan sorular" alanı boş olan
 * yatlar için şirketin kendi metinleri: iptal ve ödeme koşulları diğer yatlardaki
 * ortak metindir, sorular Exclusive'in SSS'idir. Yatın kendi alanı doluysa o
 * kullanılır. Dört dilde elle yazıldı; çeviri servisine gitmez.
 */
type Defaults = {
  policies: string[]
  payments: string[]
  marina: (place: string) => string
  included: { q: string; a: string; own: (list: string) => string }
  food: { q: string; a: string }
  bays: { q: string; a: string; own: (list: string) => string }
  hours: { q: string; a: (range: string) => string }
  swim: { q: string; a: string }
  music: { q: string; a: string }
}

const TR: Defaults = {
  policies: [
    "Rezervasyonun kesinleşmesi için toplam kiralama bedelinin %30'u kapora olarak tahsil edilir.",
    '• Rezervasyon tarihinden 10 gün veya daha uzun süre önce yapılan iptallerde, ödenen kapora tutarı iade edilir.',
    '• Rezervasyon tarihine 10 günden az süre kala yapılan iptallerde kapora tutarı iade edilmez.',
    '• Kalan ödeme tutarı, tur günü tahsil edilir.',
    '• Olumsuz hava koşulları, liman başkanlığı kararı veya güvenlik gerekçeleri nedeniyle turun gerçekleştirilememesi durumunda misafire tarih değişikliği veya tam ücret iadesi seçeneği sunulur.',
    '• İade işlemleri, onay tarihinden itibaren 7 iş günü içerisinde ödeme yapılan yöntem üzerinden gerçekleştirilir.',
  ],
  payments: ['Kapora (Online Ödeme)', 'Nakit (Tekne Sahibine)'],
  marina: (place) => `Kalkış ve dönüş noktası: ${place}.`,
  included: {
    q: 'Yat kiralama fiyatına neler dahildir?',
    a: 'Kaptan, yakıt, personel hizmeti ve standart ekipmanlar kiralama ücretine dahildir.',
    own: (list) => `Kiralama ücretine dahil olanlar: ${list}.`,
  },
  food: {
    q: 'Yiyecek ve içecek getirebilir miyiz?',
    a: 'Evet. Misafirlerimiz kendi yiyecek ve içeceklerini getirebilirler. Dilerseniz ekibimiz yiyeceklerin hazırlanması ve servisi konusunda yardımcı olabilir.',
  },
  bays: {
    q: 'Hangi koylara gidiliyor?',
    a: 'Rota misafirlerin tercihine göre şekillendirilebilir. Ayayorgi Koyu, Hacettepe Koyu, Bademli Koyu ve çevredeki diğer koylar en çok tercih edilen duraklar arasındadır.',
    own: (list) => `Rota misafirlerin tercihine göre şekillendirilebilir. Önerdiğimiz duraklar: ${list}.`,
  },
  hours: {
    q: 'Tur süresi ne kadardır?',
    a: (range) =>
      `Standart günlük kiralamalar genellikle ${range} saatleri arasında gerçekleşmektedir. Farklı saat seçenekleri için bizimle iletişime geçebilirsiniz.`,
  },
  swim: {
    q: 'Yüzme molaları veriliyor mu?',
    a: 'Evet. Dilediğiniz koyda yüzme molası verebilir ve istediğiniz kadar vakit geçirebilirsiniz.',
  },
  music: { q: 'Müzik sistemi mevcut mu?', a: 'Evet. Teknede müzik sistemi bulunmaktadır.' },
}

const EN: Defaults = {
  policies: [
    'To confirm your booking, 30% of the total rental price is collected as a deposit.',
    '• If you cancel 10 days or more before the booking date, the deposit is refunded.',
    '• If you cancel less than 10 days before the booking date, the deposit is not refunded.',
    '• The remaining amount is collected on the day of the tour.',
    '• If the tour cannot take place because of bad weather, a harbour authority decision or safety reasons, you can choose a new date or a full refund.',
    '• Refunds are made to the original payment method within 7 business days of approval.',
  ],
  payments: ['Deposit (online payment)', 'Cash (to the boat owner)'],
  marina: (place) => `Departure and return point: ${place}.`,
  included: {
    q: 'What is included in the yacht rental price?',
    a: 'The captain, fuel, crew service and standard equipment are included in the rental price.',
    own: (list) => `Included in the rental price: ${list}.`,
  },
  food: {
    q: 'Can we bring our own food and drinks?',
    a: 'Yes. You are welcome to bring your own food and drinks. If you wish, our crew can help you prepare and serve the food.',
  },
  bays: {
    q: 'Which bays do you visit?',
    a: 'The route can be planned around your preferences. Ayayorgi Bay, Hacettepe Bay, Bademli Bay and other nearby bays are among the most popular stops.',
    own: (list) => `The route can be planned around your preferences. Our suggested stops: ${list}.`,
  },
  hours: {
    q: 'How long is the tour?',
    a: (range) => `Standard daily rentals usually run between ${range}. Please contact us for other hours.`,
  },
  swim: {
    q: 'Are there swimming stops?',
    a: 'Yes. You can stop for a swim in any bay you like and stay as long as you wish.',
  },
  music: { q: 'Is there a music system on board?', a: 'Yes. There is a music system on board.' },
}

const DE: Defaults = {
  policies: [
    'Zur Bestätigung der Buchung werden 30 % des Gesamtmietpreises als Anzahlung erhoben.',
    '• Bei einer Stornierung 10 Tage oder länger vor dem Buchungsdatum wird die Anzahlung erstattet.',
    '• Bei einer Stornierung weniger als 10 Tage vor dem Buchungsdatum wird die Anzahlung nicht erstattet.',
    '• Der Restbetrag wird am Tag der Tour bezahlt.',
    '• Kann die Tour wegen schlechten Wetters, einer Entscheidung der Hafenbehörde oder aus Sicherheitsgründen nicht stattfinden, können Sie einen neuen Termin oder die volle Erstattung wählen.',
    '• Erstattungen erfolgen innerhalb von 7 Werktagen nach der Bestätigung über die ursprüngliche Zahlungsart.',
  ],
  payments: ['Anzahlung (Online-Zahlung)', 'Barzahlung (beim Bootseigner)'],
  marina: (place) => `Abfahrts- und Rückkehrort: ${place}.`,
  included: {
    q: 'Was ist im Mietpreis der Yacht enthalten?',
    a: 'Kapitän, Treibstoff, Crew-Service und Standardausrüstung sind im Mietpreis enthalten.',
    own: (list) => `Im Mietpreis enthalten: ${list}.`,
  },
  food: {
    q: 'Dürfen wir eigene Speisen und Getränke mitbringen?',
    a: 'Ja. Sie können eigene Speisen und Getränke mitbringen. Auf Wunsch hilft Ihnen unsere Crew beim Zubereiten und Servieren.',
  },
  bays: {
    q: 'Welche Buchten werden angefahren?',
    a: 'Die Route richtet sich nach Ihren Wünschen. Die Ayayorgi-Bucht, die Hacettepe-Bucht, die Bademli-Bucht und weitere Buchten in der Umgebung gehören zu den beliebtesten Stopps.',
    own: (list) => `Die Route richtet sich nach Ihren Wünschen. Unsere empfohlenen Stopps: ${list}.`,
  },
  hours: {
    q: 'Wie lange dauert die Tour?',
    a: (range) => `Tagesmieten finden in der Regel zwischen ${range} Uhr statt. Für andere Uhrzeiten kontaktieren Sie uns bitte.`,
  },
  swim: {
    q: 'Gibt es Badestopps?',
    a: 'Ja. Sie können in jeder gewünschten Bucht einen Badestopp einlegen und so lange bleiben, wie Sie möchten.',
  },
  music: { q: 'Gibt es eine Musikanlage an Bord?', a: 'Ja. An Bord gibt es eine Musikanlage.' },
}

const RU: Defaults = {
  policies: [
    'Для подтверждения бронирования взимается предоплата в размере 30% от общей стоимости аренды.',
    '• При отмене за 10 дней и более до даты бронирования предоплата возвращается.',
    '• При отмене менее чем за 10 дней до даты бронирования предоплата не возвращается.',
    '• Оставшаяся сумма оплачивается в день тура.',
    '• Если тур не может состояться из-за плохой погоды, решения портовых властей или по соображениям безопасности, вы можете выбрать другую дату или полный возврат средств.',
    '• Возврат производится тем же способом, которым была внесена оплата, в течение 7 рабочих дней с момента подтверждения.',
  ],
  payments: ['Предоплата (онлайн)', 'Наличные (владельцу судна)'],
  marina: (place) => `Место отправления и возвращения: ${place}.`,
  included: {
    q: 'Что входит в стоимость аренды яхты?',
    a: 'Капитан, топливо, обслуживание экипажа и стандартное оборудование входят в стоимость аренды.',
    own: (list) => `В стоимость аренды входит: ${list}.`,
  },
  food: {
    q: 'Можно ли взять с собой еду и напитки?',
    a: 'Да. Вы можете взять с собой еду и напитки. При желании наша команда поможет приготовить и подать блюда.',
  },
  bays: {
    q: 'Какие бухты мы посетим?',
    a: 'Маршрут можно составить по вашему желанию. Самые популярные остановки — бухты Айайорги, Хаджеттепе, Бадемли и другие бухты поблизости.',
    own: (list) => `Маршрут можно составить по вашему желанию. Рекомендуемые остановки: ${list}.`,
  },
  hours: {
    q: 'Сколько длится тур?',
    a: (range) => `Стандартная аренда на день обычно проходит в ${range}. Если вам нужно другое время, свяжитесь с нами.`,
  },
  swim: {
    q: 'Есть ли остановки для купания?',
    a: 'Да. Вы можете остановиться для купания в любой бухте и оставаться там сколько пожелаете.',
  },
  music: { q: 'Есть ли на борту музыкальная система?', a: 'Да. На борту есть музыкальная система.' },
}

const MAP: Record<SiteLocale, Defaults> = { tr: TR, en: EN, de: DE, ru: RU }

const DEFAULT_HOURS = '11:00 - 18:00'
const HOURS_IN_TEXT = /(\d{1,2}[:.]\d{2})\s*[-–—]\s*(\d{1,2}[:.]\d{2})/
const MUSIC = /müzik|ses sistemi|bluetooth|music|sound|audio|musik|музык|звук|аудио/i

export function plainTextBlock(key: string, text: string): PortableTextBlock {
  return {
    _type: 'block',
    _key: key,
    style: 'normal',
    markDefs: [],
    children: [{ _type: 'span', _key: `${key}-text`, text, marks: [] }],
  }
}

const cleanList = (items?: (string | null)[] | null) => (items ?? []).map((x) => x?.trim() ?? '').filter(Boolean)

/** Yatın kendi açıklamasında saat aralığı yazıyorsa o geçerlidir. */
function rentalHours(yacht: YachtRentalDocument): string {
  const text = `${yacht.shortDescription ?? ''} ${portableTextToPlainText(yacht.fullDescription ?? []) ?? ''}`
  const own = HOURS_IN_TEXT.exec(text)
  return own ? `${own[1]} - ${own[2]}` : DEFAULT_HOURS
}

function defaultFaqs(yacht: YachtRentalDocument, t: Defaults): { q: string; a: string }[] {
  const included = cleanList(yacht.included)
  const routes = cleanList(yacht.routeSuggestions)
  const equipment = [...cleanList(yacht.amenities), ...included]
  return [
    { q: t.included.q, a: included.length ? t.included.own(included.join(', ')) : t.included.a },
    t.food,
    { q: t.bays.q, a: routes.length ? t.bays.own(routes.join(', ')) : t.bays.a },
    ...(yacht.dailyRentalEnabled === false ? [] : [{ q: t.hours.q, a: t.hours.a(rentalHours(yacht)) }]),
    t.swim,
    ...(equipment.some((item) => MUSIC.test(item)) ? [t.music] : []),
  ]
}

/** Boş "Kiralama öncesi bilgiler" ve SSS alanlarını varsayılanlarla doldurur; dolu alanlara dokunmaz. */
export function withYachtDefaults(yacht: YachtRentalDocument, locale: SiteLocale): YachtRentalDocument {
  const t = MAP[locale] ?? TR
  const place = yacht.departurePoint?.trim() || yacht.marina?.trim()
  const hasFaqs = yacht.faqs?.some((f) => f.question?.trim() && f.answer?.length)
  return {
    ...yacht,
    cancellationPaymentPolicies: yacht.cancellationPaymentPolicies?.length
      ? yacht.cancellationPaymentPolicies
      : t.policies.map((text, i) => plainTextBlock(`policy-${i}`, text)),
    paymentMethodsAccepted: cleanList(yacht.paymentMethodsAccepted).length ? yacht.paymentMethodsAccepted : t.payments,
    marinaInformation: yacht.marinaInformation?.length
      ? yacht.marinaInformation
      : place
        ? [plainTextBlock('marina-0', t.marina(place))]
        : null,
    faqs: hasFaqs
      ? yacht.faqs
      : defaultFaqs(yacht, t).map(({ q, a }, i) => ({ question: q, answer: [plainTextBlock(`faq-${i}`, a)] })),
  }
}
