import type { SiteLocale } from '@/lib/i18n/config'

/** Misafir yorumu akışının metinleri (değerlendirme sayfası, e-posta, tur sayfası). */

export const MAX_PHOTOS = 6
export const MAX_COMMENT = 2000

const DATE_TAG: Record<SiteLocale, string> = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }

export function reviewDateLabel(date: string | null | undefined, locale: SiteLocale): string {
  const d = (date ?? '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return ''
  return new Date(`${d}T12:00:00Z`).toLocaleDateString(DATE_TAG[locale], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/** "April 2026" gibi ay + yıl (tur sayfasındaki yorum tarihleri). */
export function reviewMonthLabel(date: string | null | undefined, locale: SiteLocale): string {
  const d = (date ?? '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return ''
  const s = new Date(`${d}T12:00:00Z`).toLocaleDateString(DATE_TAG[locale], { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return s.charAt(0).toLocaleUpperCase(DATE_TAG[locale]) + s.slice(1)
}

/** ISO dil kodunun ziyaretçinin dilindeki adı ("en" → "İngilizce"). */
export function languageName(code: string | null | undefined, locale: SiteLocale): string | null {
  if (!code) return null
  try {
    const name = new Intl.DisplayNames([DATE_TAG[locale]], { type: 'language' }).of(code)
    if (!name || name === code) return null
    return name.charAt(0).toLocaleUpperCase(DATE_TAG[locale]) + name.slice(1)
  } catch {
    return null
  }
}

/** "Deniz Kaya" → "Deniz K." (yorumda görünen varsayılan ad). */
export function defaultDisplayName(first: string | null | undefined, last: string | null | undefined): string {
  const f = (first ?? '').trim().split(/\s+/)[0] ?? ''
  const l = (last ?? '').trim()
  if (!f) return l ? `${l.charAt(0).toLocaleUpperCase('tr-TR')}.` : ''
  return l ? `${f} ${l.charAt(0).toLocaleUpperCase('tr-TR')}.` : f
}

export type ReviewPageText = {
  greeting: (name: string) => string
  greetingNoName: string
  title: string
  subtitle: string
  ratingLabels: [string, string, string, string, string]
  ratingAria: (n: number) => string
  commentLabel: string
  commentPlaceholder: string
  photosTitle: string
  photosHint: string
  addPhoto: string
  removePhoto: string
  photoProcessing: string
  tooManyPhotos: string
  unreadablePhoto: (file: string) => string
  nameLabel: string
  nameHint: string
  consent: string
  submit: string
  sending: string
  needRating: string
  needName: string
  sendError: string
  thanksTitle: string
  thanksPublic: string
  thanksPending: string
  thanksPrivate: string
  alreadyTitle: string
  alreadyBody: string
  yourRating: string
  invalidTitle: string
  invalidBody: string
  unavailableBody: string
  backHome: string
  metaTitle: string
}

const TR: ReviewPageText = {
  greeting: (n) => `Merhaba ${n}, umarız harika vakit geçirmişsinizdir!`,
  greetingNoName: 'Merhaba, umarız harika vakit geçirmişsinizdir!',
  title: 'Deneyiminiz nasıldı?',
  subtitle: 'Geri bildiriminiz ekibimize ve gelecek misafirlerimize yardımcı olur.',
  ratingLabels: ['Çok kötü', 'Kötü', 'Fena değil', 'Çok iyi', 'Mükemmel'],
  ratingAria: (n) => `${n} yıldız`,
  commentLabel: 'Yorumunuz',
  commentPlaceholder: 'Deneyiminizi bizimle paylaşın',
  photosTitle: 'Fotoğraf ekleyin',
  photosHint: `İsteğe bağlı, en fazla ${MAX_PHOTOS} fotoğraf. Yorumunuzla birlikte tur sayfamızda misafir fotoğrafı olarak görünür.`,
  addPhoto: 'Fotoğraf seç',
  removePhoto: 'Fotoğrafı kaldır',
  photoProcessing: 'Hazırlanıyor…',
  tooManyPhotos: `En fazla ${MAX_PHOTOS} fotoğraf ekleyebilirsiniz.`,
  unreadablePhoto: (f) => `Bu fotoğraf açılamadı: ${f}`,
  nameLabel: 'Yorumda görünecek adınız',
  nameHint: 'Soyadınızın yalnızca baş harfi görünür.',
  consent: 'Değerlendirmem web sitesinde gösterilsin',
  submit: 'Değerlendirmeyi gönder',
  sending: 'Gönderiliyor…',
  needRating: 'Lütfen yıldızlara dokunarak puan verin.',
  needName: 'Lütfen yorumda görünecek adınızı yazın.',
  sendError: 'Gönderilemedi. Lütfen tekrar deneyin.',
  thanksTitle: 'Teşekkür ederiz!',
  thanksPublic: 'Değerlendirmeniz alındı. Yorumunuz kısa süre içinde tur sayfamızda görünecek.',
  thanksPending: 'Değerlendirmeniz alındı. Ekibimiz inceledikten sonra tur sayfamızda yayımlanacak.',
  thanksPrivate: 'Değerlendirmeniz ekibimize iletildi. Görüşleriniz turlarımızı geliştirmemize yardımcı olur.',
  alreadyTitle: 'Değerlendirmeniz bize ulaştı',
  alreadyBody: 'Bu tur için değerlendirmenizi daha önce gönderdiniz. Teşekkür ederiz!',
  yourRating: 'Puanınız',
  invalidTitle: 'Bağlantı bulunamadı',
  invalidBody: 'Bu değerlendirme bağlantısı geçersiz. E-postadaki butona dokunarak tekrar deneyin.',
  unavailableBody: 'Değerlendirme formu şu an açılamıyor. Lütfen biraz sonra tekrar deneyin.',
  backHome: 'Ana sayfaya dön',
  metaTitle: 'Turunuzu değerlendirin',
}

const EN: ReviewPageText = {
  greeting: (n) => `Hi ${n}, we hope you had a wonderful time!`,
  greetingNoName: 'Hi, we hope you had a wonderful time!',
  title: 'How was your experience?',
  subtitle: 'Your feedback helps our crew and our future guests.',
  ratingLabels: ['Very poor', 'Poor', 'Okay', 'Very good', 'Excellent'],
  ratingAria: (n) => `${n} star${n === 1 ? '' : 's'}`,
  commentLabel: 'Your review',
  commentPlaceholder: 'Tell us about your experience',
  photosTitle: 'Add photos',
  photosHint: `Optional, up to ${MAX_PHOTOS} photos. They appear with your review on our tour page as guest photos.`,
  addPhoto: 'Choose photos',
  removePhoto: 'Remove photo',
  photoProcessing: 'Preparing…',
  tooManyPhotos: `You can add up to ${MAX_PHOTOS} photos.`,
  unreadablePhoto: (f) => `This photo could not be opened: ${f}`,
  nameLabel: 'Name shown with your review',
  nameHint: 'Only the first letter of your surname is shown.',
  consent: 'Show my review on the website',
  submit: 'Send review',
  sending: 'Sending…',
  needRating: 'Please tap the stars to give a rating.',
  needName: 'Please enter the name to show with your review.',
  sendError: 'Could not send. Please try again.',
  thanksTitle: 'Thank you!',
  thanksPublic: 'We received your review. It will appear on our tour page shortly.',
  thanksPending: 'We received your review. It will be published on our tour page after our team checks it.',
  thanksPrivate: 'Your feedback has been passed to our team. It helps us make our tours better.',
  alreadyTitle: 'We already have your review',
  alreadyBody: 'You have already sent a review for this tour. Thank you!',
  yourRating: 'Your rating',
  invalidTitle: 'Link not found',
  invalidBody: 'This review link is not valid. Please open it again from the button in our email.',
  unavailableBody: 'The review form cannot be opened right now. Please try again a little later.',
  backHome: 'Back to home page',
  metaTitle: 'Review your tour',
}

const DE: ReviewPageText = {
  greeting: (n) => `Hallo ${n}, wir hoffen, Sie hatten eine wunderbare Zeit!`,
  greetingNoName: 'Hallo, wir hoffen, Sie hatten eine wunderbare Zeit!',
  title: 'Wie war Ihr Erlebnis?',
  subtitle: 'Ihr Feedback hilft unserer Crew und unseren zukünftigen Gästen.',
  ratingLabels: ['Sehr schlecht', 'Schlecht', 'In Ordnung', 'Sehr gut', 'Ausgezeichnet'],
  ratingAria: (n) => `${n} Stern${n === 1 ? '' : 'e'}`,
  commentLabel: 'Ihre Bewertung',
  commentPlaceholder: 'Erzählen Sie uns von Ihrem Erlebnis',
  photosTitle: 'Fotos hinzufügen',
  photosHint: `Optional, bis zu ${MAX_PHOTOS} Fotos. Sie erscheinen mit Ihrer Bewertung auf unserer Tourseite als Gästefotos.`,
  addPhoto: 'Fotos auswählen',
  removePhoto: 'Foto entfernen',
  photoProcessing: 'Wird vorbereitet…',
  tooManyPhotos: `Sie können bis zu ${MAX_PHOTOS} Fotos hinzufügen.`,
  unreadablePhoto: (f) => `Dieses Foto konnte nicht geöffnet werden: ${f}`,
  nameLabel: 'Name, der bei Ihrer Bewertung erscheint',
  nameHint: 'Vom Nachnamen wird nur der Anfangsbuchstabe angezeigt.',
  consent: 'Meine Bewertung auf der Website anzeigen',
  submit: 'Bewertung senden',
  sending: 'Wird gesendet…',
  needRating: 'Bitte tippen Sie auf die Sterne, um zu bewerten.',
  needName: 'Bitte geben Sie den Namen für Ihre Bewertung ein.',
  sendError: 'Senden fehlgeschlagen. Bitte versuchen Sie es erneut.',
  thanksTitle: 'Vielen Dank!',
  thanksPublic: 'Wir haben Ihre Bewertung erhalten. Sie erscheint in Kürze auf unserer Tourseite.',
  thanksPending: 'Wir haben Ihre Bewertung erhalten. Sie wird nach Prüfung durch unser Team veröffentlicht.',
  thanksPrivate: 'Ihr Feedback wurde an unser Team weitergeleitet. Es hilft uns, unsere Touren zu verbessern.',
  alreadyTitle: 'Ihre Bewertung liegt uns bereits vor',
  alreadyBody: 'Sie haben für diese Tour bereits eine Bewertung gesendet. Vielen Dank!',
  yourRating: 'Ihre Bewertung',
  invalidTitle: 'Link nicht gefunden',
  invalidBody: 'Dieser Bewertungslink ist ungültig. Bitte öffnen Sie ihn erneut über die Schaltfläche in unserer E-Mail.',
  unavailableBody: 'Das Bewertungsformular kann gerade nicht geöffnet werden. Bitte versuchen Sie es etwas später erneut.',
  backHome: 'Zur Startseite',
  metaTitle: 'Bewerten Sie Ihre Tour',
}

const RU: ReviewPageText = {
  greeting: (n) => `Здравствуйте, ${n}! Надеемся, вы прекрасно провели время!`,
  greetingNoName: 'Здравствуйте! Надеемся, вы прекрасно провели время!',
  title: 'Как вам понравилась поездка?',
  subtitle: 'Ваш отзыв помогает нашей команде и будущим гостям.',
  ratingLabels: ['Очень плохо', 'Плохо', 'Нормально', 'Очень хорошо', 'Отлично'],
  ratingAria: (n) => `${n} из 5`,
  commentLabel: 'Ваш отзыв',
  commentPlaceholder: 'Расскажите о своих впечатлениях',
  photosTitle: 'Добавьте фото',
  photosHint: `По желанию, до ${MAX_PHOTOS} фото. Они появятся вместе с отзывом на странице тура как фото гостей.`,
  addPhoto: 'Выбрать фото',
  removePhoto: 'Удалить фото',
  photoProcessing: 'Подготовка…',
  tooManyPhotos: `Можно добавить не более ${MAX_PHOTOS} фото.`,
  unreadablePhoto: (f) => `Не удалось открыть фото: ${f}`,
  nameLabel: 'Имя, которое будет показано с отзывом',
  nameHint: 'От фамилии показывается только первая буква.',
  consent: 'Показать мой отзыв на сайте',
  submit: 'Отправить отзыв',
  sending: 'Отправка…',
  needRating: 'Пожалуйста, нажмите на звёзды, чтобы поставить оценку.',
  needName: 'Пожалуйста, укажите имя для отзыва.',
  sendError: 'Не удалось отправить. Попробуйте ещё раз.',
  thanksTitle: 'Спасибо!',
  thanksPublic: 'Мы получили ваш отзыв. Скоро он появится на странице тура.',
  thanksPending: 'Мы получили ваш отзыв. Он будет опубликован после проверки нашей командой.',
  thanksPrivate: 'Ваш отзыв передан нашей команде. Он помогает нам делать туры лучше.',
  alreadyTitle: 'Ваш отзыв уже получен',
  alreadyBody: 'Вы уже отправили отзыв об этом туре. Спасибо!',
  yourRating: 'Ваша оценка',
  invalidTitle: 'Ссылка не найдена',
  invalidBody: 'Эта ссылка для отзыва недействительна. Откройте её снова кнопкой из нашего письма.',
  unavailableBody: 'Форма отзыва сейчас недоступна. Пожалуйста, попробуйте немного позже.',
  backHome: 'На главную',
  metaTitle: 'Оцените ваш тур',
}

export const REVIEW_PAGE_TEXT: Record<SiteLocale, ReviewPageText> = { tr: TR, en: EN, de: DE, ru: RU }

export type ReviewEmailText = {
  subject: (tour: string) => string
  preheader: string
  heading: (name: string) => string
  body: (tour: string, date: string) => string
  rateLabel: string
  cta: string
  photoNote: string
  footnote: string
  signoff: string
}

export const REVIEW_EMAIL_TEXT: Record<SiteLocale, ReviewEmailText> = {
  tr: {
    subject: (t) => `${t} nasıldı?`,
    preheader: 'Bir dakikanızı ayırıp turumuzu değerlendirir misiniz?',
    heading: (n) => (n ? `Merhaba ${n}, umarız harika vakit geçirmişsinizdir!` : 'Merhaba, umarız harika vakit geçirmişsinizdir!'),
    body: (t, d) => `${d ? `${d} tarihinde ` : ''}${t} turumuza katıldığınız için teşekkür ederiz. Deneyiminizi birkaç cümleyle anlatır mısınız?`,
    rateLabel: 'Turu puanlayın',
    cta: 'Değerlendirme yap',
    photoNote: 'İsterseniz turdan fotoğraflarınızı da ekleyebilirsiniz.',
    footnote: 'Yorumunuz yalnızca izin verirseniz web sitemizde gösterilir.',
    signoff: 'Poseidon ekibi',
  },
  en: {
    subject: (t) => `How was ${t}?`,
    preheader: 'Could you spare a minute to review your tour?',
    heading: (n) => (n ? `Hi ${n}, we hope you had a wonderful time!` : 'Hi, we hope you had a wonderful time!'),
    body: (t, d) => `Thank you for joining ${t}${d ? ` on ${d}` : ''}. Would you tell us about your experience in a few words?`,
    rateLabel: 'Rate your tour',
    cta: 'Write a review',
    photoNote: 'You can also add your photos from the tour.',
    footnote: 'Your review is only shown on our website if you allow it.',
    signoff: 'The Poseidon crew',
  },
  de: {
    subject: (t) => `Wie war ${t}?`,
    preheader: 'Hätten Sie eine Minute, um Ihre Tour zu bewerten?',
    heading: (n) => (n ? `Hallo ${n}, wir hoffen, Sie hatten eine wunderbare Zeit!` : 'Hallo, wir hoffen, Sie hatten eine wunderbare Zeit!'),
    body: (t, d) => `Vielen Dank, dass Sie${d ? ` am ${d}` : ''} an ${t} teilgenommen haben. Erzählen Sie uns in ein paar Sätzen von Ihrem Erlebnis?`,
    rateLabel: 'Bewerten Sie die Tour',
    cta: 'Bewertung schreiben',
    photoNote: 'Gerne können Sie auch Ihre Fotos von der Tour hinzufügen.',
    footnote: 'Ihre Bewertung wird nur mit Ihrer Zustimmung auf unserer Website gezeigt.',
    signoff: 'Ihre Poseidon-Crew',
  },
  ru: {
    subject: (t) => `Как вам ${t}?`,
    preheader: 'Уделите минуту, чтобы оценить тур?',
    heading: (n) => (n ? `Здравствуйте, ${n}! Надеемся, вы прекрасно провели время!` : 'Здравствуйте! Надеемся, вы прекрасно провели время!'),
    body: (t, d) => `Спасибо, что выбрали тур «${t}»${d ? ` (${d})` : ''}. Расскажите в нескольких словах о своих впечатлениях?`,
    rateLabel: 'Оцените тур',
    cta: 'Оставить отзыв',
    photoNote: 'Можно также добавить свои фото с тура.',
    footnote: 'Ваш отзыв появится на сайте только с вашего согласия.',
    signoff: 'Команда Poseidon',
  },
}

export type GuestReviewsSectionText = {
  photosTitle: string
  photoAlt: (name: string) => string
  showOriginal: string
  showTranslation: string
  translatedFrom: (lang: string) => string
  close: string
  prev: string
  next: string
}

export const GUEST_REVIEWS_TEXT: Record<SiteLocale, GuestReviewsSectionText> = {
  tr: {
    photosTitle: 'Misafir fotoğrafları',
    photoAlt: (n) => `${n} adlı misafirimizin tur fotoğrafı`,
    showOriginal: 'Orijinalini göster',
    showTranslation: 'Çeviriyi göster',
    translatedFrom: (l) => `Otomatik çeviri · Orijinali ${l}`,
    close: 'Kapat',
    prev: 'Önceki fotoğraf',
    next: 'Sonraki fotoğraf',
  },
  en: {
    photosTitle: 'Guest photos',
    photoAlt: (n) => `Tour photo by our guest ${n}`,
    showOriginal: 'Show original',
    showTranslation: 'Show translation',
    translatedFrom: (l) => `Automatically translated from ${l}`,
    close: 'Close',
    prev: 'Previous photo',
    next: 'Next photo',
  },
  de: {
    photosTitle: 'Gästefotos',
    photoAlt: (n) => `Tourfoto von unserem Gast ${n}`,
    showOriginal: 'Original anzeigen',
    showTranslation: 'Übersetzung anzeigen',
    translatedFrom: (l) => `Automatisch übersetzt · Original auf ${l}`,
    close: 'Schließen',
    prev: 'Vorheriges Foto',
    next: 'Nächstes Foto',
  },
  ru: {
    photosTitle: 'Фото гостей',
    photoAlt: (n) => `Фото с тура от гостя ${n}`,
    showOriginal: 'Показать оригинал',
    showTranslation: 'Показать перевод',
    translatedFrom: (l) => `Автоматический перевод · язык оригинала: ${l.toLocaleLowerCase('ru-RU')}`,
    close: 'Закрыть',
    prev: 'Предыдущее фото',
    next: 'Следующее фото',
  },
}
