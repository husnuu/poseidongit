import type { SiteLocale } from '@/lib/i18n/config'

export interface BookingConfirmationUi {
  paidTitle: (name: string) => string
  pendingCashTitle: (name: string) => string
  pendingTitle: (name: string) => string
  failedTitle: string
  cancelledTitle: string
  paidSubtitle: string
  /** Yalnızca kapora ödendiyse: "ödeme tamamlandı" denmez. */
  depositSubtitle: string
  pendingCashSubtitle: string
  pendingSubtitle: string
  failedSubtitle: string
  cancelledSubtitle: string
  reservationCode: string
  scanHint: string
  expandBoardingPass: string
  guestLabel: string
  tourLabel: string
  guestCountLabel: (n: number) => string
  mealLabel: string
  paidBadge: string
  depositPaidBadge: string
  remainingCashLabel: string
  remainingCashNote: string
  /** Yat kaporası: iskelede biniş/kapı yok, kalan tekne sahibine ödenir. */
  yachtRemainingLabel: string
  yachtRemainingNote: string
  cashDueBadge: string
  pendingBadge: string
  addToCalendar: string
  appleOutlookCalendar: string
  googleCalendar: string
  changeDate: string
  requestRefund: string
  refundModalTitle: string
  refundModalBody: string
  refundReasonLabel: string
  refundReasonPlaceholder: string
  refundModalCancel: string
  refundModalConfirm: string
  refundSending: string
  refundAlreadyRequestedNotice: string
  refundNotOnlinePaidText: string
  refundWindowClosedText: string
  refundPolicyText: (deadline: string) => string
  guestListTitle: string
  editInfoLink: string
  boatBarTitle: string
  boatBarDesc: string
  boatBarCta: string
  whereTitle: string
  boardingStartLabel: string
  latestBoardingLabel: string
  departureTimeLabel: string
  viewOnMap: string
  whatToBringTitle: string
  whatToBringText: string
  equipmentProvidedText: string
  foodDrinkTitle: string
  foodDrinkPolicyText: string
  needHelpTitle: string
  whatsappCta: string
  viewTicket: string
  downloadPdf: string
  backHome: string
  boardingPassTitle: string
  boardingPassHint: string
  reservationOwner: string
  guestsCount: string
  viewFullTicket: string
  close: string
  dateLabel: string
  boardingFrom: (time: string) => string
  classLabel: string
  paymentTitle: string
  totalLabel: string
  paidLabel: string
  paidDepositLabel: string
  statusLabel: string
  manageTitle: string
  calendarDesc: string
  changeDateDesc: string
  beforeTitle: string
  equipmentTitle: string
  helpText: string
}

const TR: BookingConfirmationUi = {
  paidTitle: (name) => (name ? `Teşekkürler ${name}! Rezervasyonunuz onaylandı.` : 'Rezervasyonunuz onaylandı!'),
  pendingCashTitle: (name) => (name ? `Teşekkürler ${name}! Rezervasyonunuz alındı.` : 'Rezervasyonunuz alındı!'),
  pendingTitle: (name) => (name ? `Teşekkürler ${name}!` : 'Ödemeniz alındı'),
  failedTitle: 'Ödeme tamamlanamadı',
  cancelledTitle: 'Rezervasyon iptal edildi',
  paidSubtitle: 'Ödemeniz başarıyla tamamlandı. Biletiniz e-posta adresinize gönderildi.',
  depositSubtitle: 'Kaporanız alındı ve yeriniz ayrıldı. Biletiniz e-posta adresinize gönderildi.',
  pendingCashSubtitle: 'Toplam tutarı tur günü kapıda nakit olarak ödersiniz.',
  pendingSubtitle: 'Kesin onay ve biletiniz birkaç saniye içinde e-postanıza ulaşacaktır.',
  failedSubtitle: 'Bu rezervasyon ödeme aşamasında başarısız olarak işaretlendi. Sorun devam ederse lütfen bizimle iletişime geçin.',
  cancelledSubtitle: 'Bu bilet artık geçerli değil. Bir yanlışlık olduğunu düşünüyorsanız bize yazın.',
  reservationCode: 'Rezervasyon kodu',
  scanHint: 'Ekip biniş sırasında bunu okutur',
  expandBoardingPass: 'Biniş kartını büyüt',
  guestLabel: 'Misafir',
  tourLabel: 'Tur',
  guestCountLabel: (n) => `${n} misafir`,
  mealLabel: 'Yemek',
  paidBadge: 'Ödeme tamamlandı',
  depositPaidBadge: 'Kapora ödendi',
  remainingCashLabel: 'Kalan (kapıda nakit)',
  remainingCashNote: 'Kalan tutarı tur günü kapıda nakit olarak ödersiniz.',
  yachtRemainingLabel: 'Kalan tutar (nakit)',
  yachtRemainingNote: 'Kalan ödeme tur günü nakit olarak alınmaktadır.',
  cashDueBadge: 'Kapıda nakit ödenecek',
  pendingBadge: 'Ödeme bekleniyor',
  addToCalendar: 'Takvime ekle',
  appleOutlookCalendar: 'Apple / Outlook takvimi',
  googleCalendar: 'Google Takvim',
  changeDate: 'Tarihi değiştir',
  requestRefund: 'İade talebi gönder',
  refundModalTitle: 'İade talebi gönder',
  refundModalBody:
    'Talebiniz yöneticilerimize iletilecek ve 24 saat içinde sonuçlanacaktır. Onaylanma anında ödemeniz kartınıza iade edilir.',
  refundReasonLabel: 'İade nedeni (opsiyonel)',
  refundReasonPlaceholder: 'Örn. tarih değişikliği yapamadım, hava koşulları, vb.',
  refundModalCancel: 'Vazgeç',
  refundModalConfirm: 'Talebi gönder',
  refundSending: 'Gönderiliyor…',
  refundAlreadyRequestedNotice:
    'İade talebiniz yöneticilerimize iletildi. 24 saat içinde sonuçlanacaktır; onaylanma anında size e-posta gönderilecektir.',
  refundNotOnlinePaidText: 'Bu rezervasyon online ödenmediği için sadece iletişim kanalları üzerinden işlem yapılabilir.',
  refundWindowClosedText: 'Tur kalkışına 24 saatten az kaldığı için iade talebi gönderilemez. Lütfen bizimle iletişime geçin.',
  refundPolicyText: (deadline) => `${deadline} tarihine kadar iade talebi gönderebilirsiniz.`,
  guestListTitle: 'Misafir listesi',
  editInfoLink: 'Bilgilerinizi düzenleyin',
  boatBarTitle: 'Tekne barı',
  boatBarDesc: 'Kokteyller, soğuk içecekler ve daha fazlası',
  boatBarCta: 'Bar menüsünü gör',
  whereTitle: 'Toplanma noktası',
  boardingStartLabel: 'Biniş başlar',
  latestBoardingLabel: 'En geç biniş',
  departureTimeLabel: 'Kalkış',
  viewOnMap: 'Haritada görüntüle',
  whatToBringTitle: 'Getirmeniz gerekenler',
  whatToBringText:
    'Yüzme kıyafetleri, güneş kremi, şapka, havlu ve yüzme molaları arasında rahat hareket edebilmeniz için hafif kıyafetler getirmenizi öneririz.',
  equipmentProvidedText: 'Can yeleği gibi güvenlik ekipmanları tarafımızdan temin edilmektedir.',
  foodDrinkTitle: 'Yiyecek ve içecek',
  foodDrinkPolicyText: 'Dışarıdan yiyecek getirmeniz serbesttir; içecek getirilmesine izin verilmemektedir.',
  needHelpTitle: 'Sorunuz mu var?',
  whatsappCta: "WhatsApp'tan yazın",
  viewTicket: 'Biletimi görüntüle',
  downloadPdf: 'Biletimi indir (PDF)',
  backHome: 'Ana sayfaya dön',
  boardingPassTitle: 'Biniş kartı',
  boardingPassHint: 'Biniş sırasında ekibe gösterin',
  reservationOwner: 'Rezervasyon sahibi',
  guestsCount: 'Misafirler',
  viewFullTicket: 'Tam bileti görüntüle / yazdır',
  close: 'Kapat',
  dateLabel: 'Tarih',
  boardingFrom: (time) => `Biniş başlangıcı ${time}`,
  classLabel: 'Sınıf',
  paymentTitle: 'Ödeme',
  totalLabel: 'Toplam tutar',
  paidLabel: 'Ödenen',
  paidDepositLabel: 'Ödenen kapora',
  statusLabel: 'Ödeme durumu',
  manageTitle: 'Rezervasyonunuzu yönetin',
  calendarDesc: 'Tur gününü ve saatini takviminize kaydedin.',
  changeDateDesc: 'Müsait günlerden yeni bir tarih seçin.',
  beforeTitle: 'Tura gelmeden önce',
  equipmentTitle: 'Güvenlik ekipmanı',
  helpText: 'Bize telefon, WhatsApp veya e-posta ile ulaşabilirsiniz.',
}

const EN: BookingConfirmationUi = {
  paidTitle: (name) => (name ? `Thank you, ${name}! Your booking is confirmed.` : 'Your booking is confirmed!'),
  pendingCashTitle: (name) => (name ? `Thank you, ${name}! We received your booking.` : 'Your booking has been received!'),
  pendingTitle: (name) => (name ? `Thank you, ${name}!` : 'Payment received'),
  failedTitle: 'Payment could not be completed',
  cancelledTitle: 'Booking cancelled',
  paidSubtitle: 'Your payment was completed successfully. Your ticket has been sent to your email.',
  depositSubtitle: 'Your deposit has been received and your places are reserved. Your ticket has been sent to your email.',
  pendingCashSubtitle: 'You pay the total amount in cash at boarding on the day of the tour.',
  pendingSubtitle: 'Your final confirmation and ticket will arrive in your inbox shortly.',
  failedSubtitle: 'This booking was marked as failed during payment. Please contact us if the issue persists.',
  cancelledSubtitle: 'This ticket is no longer valid. If you think this is a mistake, please contact us.',
  reservationCode: 'Reservation code',
  scanHint: 'The crew will scan this at boarding',
  expandBoardingPass: 'Expand boarding pass',
  guestLabel: 'Guest',
  tourLabel: 'Tour',
  guestCountLabel: (n) => `${n} guest${n === 1 ? '' : 's'}`,
  mealLabel: 'Meal',
  paidBadge: 'Payment completed',
  depositPaidBadge: 'Deposit paid',
  remainingCashLabel: 'Remaining (cash at boarding)',
  remainingCashNote: 'You pay the remaining balance in cash at boarding on the day of the tour.',
  yachtRemainingLabel: 'Remaining (cash)',
  yachtRemainingNote: 'The remaining balance is paid in cash on the day of the tour.',
  cashDueBadge: 'Cash due at boarding',
  pendingBadge: 'Payment pending',
  addToCalendar: 'Add to calendar',
  appleOutlookCalendar: 'Apple / Outlook calendar',
  googleCalendar: 'Google Calendar',
  changeDate: 'Change date',
  requestRefund: 'Request a refund',
  refundModalTitle: 'Request a refund',
  refundModalBody:
    'Your request will be sent to our team and resolved within 24 hours. Once approved, your payment will be refunded to your card.',
  refundReasonLabel: 'Reason (optional)',
  refundReasonPlaceholder: 'E.g. could not change the date, weather conditions, etc.',
  refundModalCancel: 'Cancel',
  refundModalConfirm: 'Send request',
  refundSending: 'Sending…',
  refundAlreadyRequestedNotice:
    'Your refund request has been sent to our team. It will be resolved within 24 hours; you will receive an email once it is approved.',
  refundNotOnlinePaidText: 'This booking was not paid online, so changes can only be made through our contact channels.',
  refundWindowClosedText: 'Less than 24 hours remain until departure, so a refund request can no longer be sent. Please contact us.',
  refundPolicyText: (deadline) => `You can request a refund until ${deadline}.`,
  guestListTitle: 'Guest list',
  editInfoLink: 'Edit your details',
  boatBarTitle: 'Boat bar',
  boatBarDesc: 'Cocktails, cold drinks and more',
  boatBarCta: 'View bar menu',
  whereTitle: 'Meeting point',
  boardingStartLabel: 'Boarding starts',
  latestBoardingLabel: 'Latest boarding',
  departureTimeLabel: 'Departure',
  viewOnMap: 'View on map',
  whatToBringTitle: 'What to bring',
  whatToBringText:
    "Swimwear, sunscreen, a hat, a towel, and light clothing to move comfortably between swim stops.",
  equipmentProvidedText: 'Safety equipment such as life jackets is provided on board.',
  foodDrinkTitle: 'Food and drinks',
  foodDrinkPolicyText: "You're welcome to bring your own food; outside drinks are not permitted on board.",
  needHelpTitle: 'Need help?',
  whatsappCta: 'Message us on WhatsApp',
  viewTicket: 'View my ticket',
  downloadPdf: 'Download ticket (PDF)',
  backHome: 'Back to homepage',
  boardingPassTitle: 'Boarding pass',
  boardingPassHint: 'Show this to the crew at boarding',
  reservationOwner: 'Reservation holder',
  guestsCount: 'Guests',
  viewFullTicket: 'View / print full ticket',
  close: 'Close',
  dateLabel: 'Date',
  boardingFrom: (time) => `Boarding from ${time}`,
  classLabel: 'Class',
  paymentTitle: 'Payment',
  totalLabel: 'Total',
  paidLabel: 'Paid',
  paidDepositLabel: 'Deposit paid',
  statusLabel: 'Payment status',
  manageTitle: 'Manage your booking',
  calendarDesc: 'Save the day and time of the tour to your calendar.',
  changeDateDesc: 'Choose a new date from the available days.',
  beforeTitle: 'Before you come',
  equipmentTitle: 'Safety equipment',
  helpText: 'You can reach us by phone, WhatsApp or email.',
}

const RU: BookingConfirmationUi = {
  paidTitle: (name) => (name ? `Спасибо, ${name}! Ваше бронирование подтверждено.` : 'Ваше бронирование подтверждено!'),
  pendingCashTitle: (name) => (name ? `Спасибо, ${name}! Мы получили ваше бронирование.` : 'Ваше бронирование получено!'),
  pendingTitle: (name) => (name ? `Спасибо, ${name}!` : 'Платёж получен'),
  failedTitle: 'Не удалось завершить оплату',
  cancelledTitle: 'Бронирование отменено',
  paidSubtitle: 'Ваш платёж успешно завершён. Билет отправлен на вашу электронную почту.',
  depositSubtitle: 'Депозит получен, места забронированы. Билет отправлен на вашу электронную почту.',
  pendingCashSubtitle: 'Полная сумма оплачивается наличными при посадке в день тура.',
  pendingSubtitle: 'Окончательное подтверждение и билет поступят на вашу почту в течение нескольких секунд.',
  failedSubtitle: 'Это бронирование было отмечено как неудавшееся во время оплаты. Если проблема повторится, пожалуйста, свяжитесь с нами.',
  cancelledSubtitle: 'Этот билет больше не действителен. Если вы считаете, что это ошибка, напишите нам.',
  reservationCode: 'Код бронирования',
  scanHint: 'Экипаж отсканирует это при посадке',
  expandBoardingPass: 'Развернуть посадочный талон',
  guestLabel: 'Гость',
  tourLabel: 'Тур',
  guestCountLabel: (n) => `${n} гостей`,
  mealLabel: 'Питание',
  paidBadge: 'Оплата завершена',
  depositPaidBadge: 'Депозит оплачен',
  remainingCashLabel: 'Остаток (наличными при посадке)',
  remainingCashNote: 'Остаток оплачивается наличными при посадке в день тура.',
  yachtRemainingLabel: 'Остаток (наличными)',
  yachtRemainingNote: 'Остаток оплачивается наличными в день тура.',
  cashDueBadge: 'Оплата наличными при посадке',
  pendingBadge: 'Ожидается оплата',
  addToCalendar: 'Добавить в календарь',
  appleOutlookCalendar: 'Календарь Apple / Outlook',
  googleCalendar: 'Календарь Google',
  changeDate: 'Изменить дату',
  requestRefund: 'Запросить возврат',
  refundModalTitle: 'Запрос на возврат средств',
  refundModalBody:
    'Ваш запрос будет отправлен нашей команде и рассмотрен в течение 24 часов. После одобрения средства будут возвращены на вашу карту.',
  refundReasonLabel: 'Причина (необязательно)',
  refundReasonPlaceholder: 'Например: не удалось изменить дату, погодные условия и т.д.',
  refundModalCancel: 'Отмена',
  refundModalConfirm: 'Отправить запрос',
  refundSending: 'Отправка…',
  refundAlreadyRequestedNotice:
    'Ваш запрос на возврат отправлен нашей команде. Он будет рассмотрен в течение 24 часов; после одобрения вы получите письмо на электронную почту.',
  refundNotOnlinePaidText: 'Это бронирование не было оплачено онлайн, поэтому изменения можно внести только через наши каналы связи.',
  refundWindowClosedText: 'До отправления осталось менее 24 часов, поэтому запрос на возврат больше не может быть отправлен. Пожалуйста, свяжитесь с нами.',
  refundPolicyText: (deadline) => `Вы можете запросить возврат до ${deadline}.`,
  guestListTitle: 'Список гостей',
  editInfoLink: 'Изменить свои данные',
  boatBarTitle: 'Бар на борту',
  boatBarDesc: 'Коктейли, холодные напитки и многое другое',
  boatBarCta: 'Посмотреть меню бара',
  whereTitle: 'Место встречи',
  boardingStartLabel: 'Посадка начинается',
  latestBoardingLabel: 'Последняя посадка',
  departureTimeLabel: 'Отправление',
  viewOnMap: 'Посмотреть на карте',
  whatToBringTitle: 'Что взять с собой',
  whatToBringText:
    'Рекомендуем взять плавательную одежду, солнцезащитный крем, шляпу, полотенце и лёгкую одежду, чтобы было удобно передвигаться между остановками для купания.',
  equipmentProvidedText: 'Спасательные жилеты и другое оборудование безопасности предоставляются на борту.',
  foodDrinkTitle: 'Еда и напитки',
  foodDrinkPolicyText: 'Вы можете привезти свою еду; приносить напитки с собой на борт не разрешается.',
  needHelpTitle: 'Нужна помощь?',
  whatsappCta: 'Напишите нам в WhatsApp',
  viewTicket: 'Посмотреть мой билет',
  downloadPdf: 'Скачать билет (PDF)',
  backHome: 'Вернуться на главную',
  boardingPassTitle: 'Посадочный талон',
  boardingPassHint: 'Покажите это экипажу при посадке',
  reservationOwner: 'Владелец бронирования',
  guestsCount: 'Гости',
  viewFullTicket: 'Посмотреть / распечатать полный билет',
  close: 'Закрыть',
  dateLabel: 'Дата',
  boardingFrom: (time) => `Посадка с ${time}`,
  classLabel: 'Класс',
  paymentTitle: 'Оплата',
  totalLabel: 'Итого',
  paidLabel: 'Оплачено',
  paidDepositLabel: 'Оплаченный депозит',
  statusLabel: 'Статус оплаты',
  manageTitle: 'Управление бронированием',
  calendarDesc: 'Сохраните день и время тура в календаре.',
  changeDateDesc: 'Выберите новую дату из доступных.',
  beforeTitle: 'Перед туром',
  equipmentTitle: 'Средства безопасности',
  helpText: 'Свяжитесь с нами по телефону, в WhatsApp или по электронной почте.',
}

const MAP: Record<SiteLocale, BookingConfirmationUi> = { tr: TR, en: EN, de: EN, ru: RU }

export function getBookingConfirmationUi(locale: SiteLocale): BookingConfirmationUi {
  return MAP[locale] ?? TR
}
