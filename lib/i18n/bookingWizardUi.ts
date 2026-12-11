import type { SiteLocale } from './config'
import { NUMBER_LOCALE } from './localizedLabels'

export type FirstClassLocaUi = {
  ariaGroup: string
  taken: string
  selected: string
  yourBooth: string
  available: string
  selectedIconAria: string
  current: string
  availableBadge: string
  twoPerson: string
  bowRowLabel: string
  row2Label: string
  selectedOfRequired: (selected: number, required: number) => string
}

export type BookingWizardUi = {
  locale: SiteLocale
  numberLocale: string
  firstClassLoca: FirstClassLocaUi
  rulesTitleFallback: string
  bookingRulesToggle: string
  guestCountTitle: string
  guestCountSuffix: string
  adult: string
  adultAge: string
  child: string
  childAge: string
  baby: string
  babyAge: string
  ariaDecAdult: string
  ariaIncAdult: string
  ariaDecChild: string
  ariaIncChild: string
  ariaDecBaby: string
  ariaIncBaby: string
  maxGuestsError: (max: number) => string
  selectDateTitle: string
  prevMonthAria: string
  nextMonthAria: string
  nextYearAria: string
  selectMonthAria: string
  selectYearAria: string
  weekdaysShort: string[]
  classSelectTitle: string
  extrasTitle: string
  extraPerPersonSuffix: string
  extraTotalSuffix: string
  extraNoteDefaultLabel: string
  extrasDoneButton: string
  extrasSkipButton: string
  extrasSummaryNone: string
  selectLocaFirstHint: string
  extraQuantityLabel: string
  decreaseAria: string
  increaseAria: string
  extrasSummarySelected: (n: number) => string
  bungalowTwoPersonOdd: string
  statusFull: string
  statusClosed: string
  statusInsufficientCap: string
  remainingAfterBookings: (cap: number) => string
  quotaFullThisDate: string
  lastNSpots: (n: number) => string
  selectedBadge: string
  selectedButtonLabel: string
  perPersonSlashSuffix: string
  adultPriceLine: (dateFormatted: string, priceFormatted: string) => string
  remainingSpots: (cap: number) => string
  insufficientCapLine: () => string
  firstClassAdultsOnly: string
  classCapacityShortage: () => string
  /** Tek fiyat turu (sınıf yok): seçilen tarihte yeterli yer yok. */
  singlePriceCapacityShortage: string
  /** Özel tur (grup fiyatı, ödeme yok) metinleri. */
  privateTourSubmitCta: string
  privateTourGroupPriceLabel: string
  privateTourPaymentLabel: string
  privateTourPaymentValue: string
  privateTourSuccessTitle: string
  privateTourSuccessBody: string
  /** Özel turda tekne seçimi (bkz. lib/sanity/privateBoats.ts). */
  boatSelectTitle: string
  boatRecommendedBadge: string
  boatDetails: string
  boatDetailsAria: (name: string) => string
  continueWithBoat: (name: string) => string
  boatCabins: (n: number) => string
  boatGuests: (n: number) => string
  boatWc: (n: string) => string
  boatCapacityShort: (n: number) => string
  boatUnavailableOnDate: string
  boatNoneAvailable: string
  boatAmenitiesTitle: string
  boatSpecsTitle: string
  boatSpecBuildYear: string
  boatSpecCapacity: string
  boatSpecCabins: string
  boatSpecWc: string
  boatSpecLength: string
  boatSpecCrew: string
  boatAllPhotos: (n: number) => string
  boatPhotoAlt: (name: string, i: number) => string
  boatPhotoPrev: string
  boatPhotoNext: string
  boatSelectedAria: string
  boatChoose: string
  locaSelectTitle: string
  locaSelectAria: string
  summaryTitle: string
  tourOverlayLabel: string
  labelDate: string
  labelClass: string
  labelParticipants: string
  labelUnitPrice: string
  peopleCount: (n: number) => string
  totalLabel: string
  dueNowLabel: string
  /** Adım 3 özet: kapora satırı */
  payDepositNowLabel: (percent: number) => string
  /** Adım 3 özet: kalan tutar satırı */
  payRemainingAtDoorLabel: string
  formHeadingSr: string
  yourDetailsTitle: string
  labelFirstName: string
  labelLastName: string
  labelEmail: string
  labelPhone: string
  labelNote: string
  pickupLabel: string
  pickupAria: string
  ticketDeliveryNotice: string
  otherGuestsTitle: string
  otherGuestsHint: string
  labelMealPreference: string
  mealPreferenceAriaSuffix: string
  mealFallbackTitle: string
  labelGenderPrimary: string
  labelGender: string
  genderMale: string
  genderFemale: string
  genderAriaSuffix: string
  infantGenderLabel: (index: number) => string
  allMaleBlocked: string
  paymentInfoTitle: string
  payNowSummary: (amount: string, percent: number) => string
  remainingPayTourDay: (amount: string) => string
  testModeTitle: string
  /** <em>{pay button label}</em> öncesi */
  testModePageBeforePay: string
  /** <em>{pay button label}</em> sonrası */
  testModePageAfterPay: string
  testModeModalBeforePay: string
  testModeModalAfterPay: string
  /** Nestpay 3D: kart banka sayfasında; bizde kart alanı yok */
  nestpayRedirectTitle: string
  nestpayRedirectBody: string
  cardDetailsTitle: string
  cardholderName: string
  cardNumber: string
  cardExpiry: string
  cardCvc: string
  termsLinkText: string
  termsCheckboxLead: string
  termsCheckboxTrail: string
  distanceSalesAgreementLinkText: string
  distanceSalesAgreementLead: string
  /** İki link arasındaki bağlaç — örn. " ve " */
  distanceSalesAgreementMiddle: string
  /** İkinci link: Şartlar ve Koşullar */
  distanceSalesAgreementLinkText2: string
  distanceSalesAgreementTrail: string
  /** WhatsApp bildirim izni kutusu. */
  whatsappOptInLabel: string
  back: string
  backAria: string
  closeAria: string
  continue: string
  toPayment: string
  confirmCashReservation: string
  processing: string
  pay: string
  payAria: string
  capacityClassShortage: () => string
  serverError: (status: number) => string
  bookingSaveFailed: (status: number) => string
  invalidServerResponse: string
  connectionError: string
  doneReturnToTour: string
  paymentSuccessTitle: string
  refLabel: string
  sheetTour: string
  sheetDate: string
  sheetClass: string
  sheetTotal: string
  ticketFootnote: string
  viewTicket: string
  manageBookingHintBefore: string
  manageBookingLink: string
  manageBookingHintAfter: string
  modalTitle: string
  modalCloseAria: string
  pageFactsHeading: string
  pageAboutHeading: string
  pageStartTime: string
  pageReturnTime: string
  pageDetailsHeading: string
  stepProgressAria: (step: number, max: number) => string
  savingReservation: string
  close: string
  stepLoadError: string
  paymentSummaryTitle: string
  paymentSummarySubtitle: string
  paymentTotalPrice: string
  paymentDueNow: string
  depositBadge: (percent: number) => string
  paymentRemainingTourDay: string
  selectClassButton: string
  selectClassAriaPickLoca: (classLabel: string) => string
  selectClassAriaContinue: (classLabel: string) => string
  classAriaAvailable: string
  classAriaInsufficient: string
  classAriaFull: string
  classAriaClosed: string
  calendarDayAria: (dayNum: number, isoDate: string, pricePart: string) => string
  validation: {
    firstName: string
    lastName: string
    emailRequired: string
    emailInvalid: string
    phoneRequired: string
    phoneInvalid: string
    travelerFirst: string
    travelerLast: string
    mealPreference: string
    gender: string
    cardNumber: string
    cardExpiry: string
    cardCvc: string
    cardHolderName: string
  }
}

const UI: Record<SiteLocale, BookingWizardUi> = {
  tr: {
    locale: 'tr',
    numberLocale: NUMBER_LOCALE.tr,
    firstClassLoca: {
      ariaGroup: 'First Class loca seçimi',
      taken: 'Dolu',
      selected: 'Seçildi',
      yourBooth: 'Sizin loca',
      available: 'Uygun',
      selectedIconAria: 'Seçildi',
      current: 'Mevcut',
      availableBadge: 'Uygun',
      twoPerson: '2 Kişilik',
      bowRowLabel: 'Teknenin önü · 1. Sıra',
      row2Label: '2. Sıra',
      selectedOfRequired: (s, r) => `${s} / ${r} loca seçildi`,
    },
    rulesTitleFallback: 'Rezervasyon Bilgileri',
    bookingRulesToggle: 'Rezervasyon kuralları',
    guestCountTitle: 'Tarih',
    guestCountSuffix: 'kişi',
    adult: 'Yetişkin',
    adultAge: '11–99 yaş',
    child: 'Çocuk',
    childAge: '6–10 yaş',
    baby: 'Bebek',
    babyAge: '0–5 yaş',
    ariaDecAdult: 'Yetişkin azalt',
    ariaIncAdult: 'Yetişkin artır',
    ariaDecChild: 'Çocuk azalt',
    ariaIncChild: 'Çocuk artır',
    ariaDecBaby: 'Bebek azalt',
    ariaIncBaby: 'Bebek artır',
    maxGuestsError: (max) => `En fazla ${max} kişi seçebilirsiniz.`,
    selectDateTitle: 'Tarih Seçin',
    prevMonthAria: 'Önceki ay',
    nextMonthAria: 'Sonraki ay',
    nextYearAria: 'Sonraki yıl',
    selectMonthAria: 'Ay seçin',
    selectYearAria: 'Yıl seçin',
    weekdaysShort: ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'],
    classSelectTitle: 'Sınıf Seçimi',
    extrasTitle: 'Ekstralar',
    extraPerPersonSuffix: 'kişi başı',
    extraTotalSuffix: 'toplam',
    extraNoteDefaultLabel: 'Ek bilgi',
    extrasDoneButton: 'Tamam',
    extrasSkipButton: 'Ekstra İstemiyorum',
    extrasSummaryNone: 'Ekstraları görmek için dokunun',
    selectLocaFirstHint: 'Önce localarınızı seçin',
    extraQuantityLabel: 'Kaç kişi için?',
    decreaseAria: 'Azalt',
    increaseAria: 'Artır',
    extrasSummarySelected: (n) => `${n} ekstra seçildi`,
    bungalowTwoPersonOdd:
      'Bu alandaki bungalov yataklarımız 2 kişiliktir. Tek sayılı kişi ile rezervasyon verilmemektedir.',
    statusFull: 'DOLU',
    statusClosed: 'KAPALI',
    statusInsufficientCap: 'KAPASİTE YETERSİZ',
    remainingAfterBookings: (cap) => `Mevcut rezervasyonlardan sonra kalan: ${cap} kişi`,
    quotaFullThisDate: 'Bu tarih için kontenjan dolmuştur',
    lastNSpots: (n) => `Son ${n} yer`,
    selectedBadge: 'SEÇİLDİ',
    selectedButtonLabel: 'Seçildi',
    perPersonSlashSuffix: '/kişi',
    adultPriceLine: (d, p) => `Yetişkin (${d}): ${p} ₺`,
    remainingSpots: (cap) => `Kalan: ${cap} kişi`,
    insufficientCapLine: () =>
      'Seçtiğiniz kişi sayısı için yeterli yer kalmamış. Başka sınıf seçin veya kişi sayısını azaltın.',
    firstClassAdultsOnly: 'First class için sadece 16 yaş üstü misafirler kabul edilmektedir.',
    classCapacityShortage: () =>
      'Bu sınıf için yeterli kapasite yok. Başka sınıf seçin veya kişi sayısını azaltın.',
    singlePriceCapacityShortage:
      'Bu tarihte seçtiğiniz kişi sayısına yetecek yer kalmamış. Başka bir tarih seçin veya kişi sayısını azaltın.',
    privateTourSubmitCta: 'Rezervasyon talebi gönder',
    privateTourGroupPriceLabel: 'Grup fiyatı',
    privateTourPaymentLabel: 'Ödeme',
    privateTourPaymentValue: 'Onaydan sonra',
    privateTourSuccessTitle: 'Talebiniz alındı',
    privateTourSuccessBody: 'Özel tur talebinizi aldık. Ekibimiz uygunluğu kontrol edip en kısa sürede sizinle iletişime geçecek. Bu aşamada ödeme alınmaz; talebinizin özeti e-posta adresinize gönderildi.',
    boatSelectTitle: 'Tekne seçin',
    boatRecommendedBadge: 'Kaptanın tavsiyesi',
    boatDetails: 'Detaylar',
    boatDetailsAria: (name) => `${name} teknesinin detayları`,
    continueWithBoat: (name) => `${name} ile devam et`,
    boatCabins: (n) => `${n} kabin`,
    boatGuests: (n) => `${n} misafir`,
    boatWc: (n) => `${n} WC`,
    boatCapacityShort: (n) => `En fazla ${n} misafir alır`,
    boatUnavailableOnDate: 'Bu tarihte müsait değil',
    boatNoneAvailable: 'Seçtiğiniz tarih ve kişi sayısı için uygun tekne yok. Lütfen geri dönüp tarihi ya da kişi sayısını değiştirin.',
    boatAmenitiesTitle: 'Teknedeki olanaklar',
    boatSpecsTitle: 'Teknik özellikler',
    boatSpecBuildYear: 'Yapım yılı',
    boatSpecCapacity: 'Yolcu kapasitesi',
    boatSpecCabins: 'Kabin',
    boatSpecWc: 'WC',
    boatSpecLength: 'Uzunluk',
    boatSpecCrew: 'Kaptan ve mürettebat',
    boatAllPhotos: (n) => `Tüm fotoğrafları gör (+${n})`,
    boatPhotoAlt: (name, i) => `${name} teknesi, fotoğraf ${i}`,
    boatPhotoPrev: 'Önceki fotoğraf',
    boatPhotoNext: 'Sonraki fotoğraf',
    boatSelectedAria: 'Seçili tekne',
    boatChoose: 'Bu tekneyi seç',
    locaSelectTitle: 'Loca Seçimi',
    locaSelectAria: 'First Class loca seçimi',
    summaryTitle: 'Rezervasyon özeti',
    tourOverlayLabel: 'Tekne Turu',
    labelDate: 'Tarih',
    labelClass: 'Sınıf',
    labelParticipants: 'Katılımcı',
    labelUnitPrice: 'Birim fiyat',
    peopleCount: (n) => `${n} kişi`,
    totalLabel: 'Toplam',
    dueNowLabel: 'Şimdi ödenecek tutar',
    payDepositNowLabel: (percent) => `%${percent} kapora — şimdi ödeyin`,
    payRemainingAtDoorLabel: 'Kalan — kapıda ödeyin',
    formHeadingSr: 'Bilgileriniz',
    yourDetailsTitle: 'Bilgiler',
    labelFirstName: 'Ad *',
    labelLastName: 'Soyad *',
    labelEmail: 'E-posta Adresiniz *',
    labelPhone: 'Telefon Numarası *',
    labelNote: 'Alerji, beslenme gereksinimleri veya özel isteğiniz? (Opsiyonel)',
    pickupLabel: 'Toplanma / Alım noktası',
    pickupAria: 'Toplanma noktası seçin',
    ticketDeliveryNotice: 'Bilet bilgileriniz SMS ve e-postayla ücretsiz gönderilecektir.',
    otherGuestsTitle: 'Diğer yolcular',
    otherGuestsHint: 'Diğer misafirlerin bilgilerini doldurun.',
    labelMealPreference: 'Yemek tercihi *',
    mealPreferenceAriaSuffix: 'yemek tercihi',
    mealFallbackTitle: 'Yemek tercihi',
    labelGenderPrimary: 'Cinsiyet',
    labelGender: 'Cinsiyet',
    genderMale: 'Bay',
    genderFemale: 'Bayan',
    genderAriaSuffix: 'cinsiyet',
    infantGenderLabel: (index) => `Bebek ${index}`,
    allMaleBlocked: 'Rezervasyonu tamamlayabilmek için yolcular arasında en az bir bayan bulunmalıdır.',
    paymentInfoTitle: 'Ödeme Bilgileri',
    payNowSummary: (amount, percent) => `Şimdi öde: ${amount} ₺ (%${percent})`,
    remainingPayTourDay: (amount) => `Kalan: ${amount} ₺ (tur günü öde)`,
    testModeTitle: 'Test modu aktif',
    testModePageBeforePay: 'Sanal POS kapalı olsa da alttaki ',
    testModePageAfterPay: ' butonu ile rezervasyon oluşturup veri/e-posta akışını test edebilirsiniz.',
    testModeModalBeforePay: 'Sanal POS kapalı olsa da bu ekranda ',
    testModeModalAfterPay: ' ile rezervasyonu test amaçlı oluşturabilirsiniz.',
    nestpayRedirectTitle: 'Güvenli ödeme',
    nestpayRedirectBody:
      'Ödeme, bankanın güvenli sayfasında tamamlanır; kart bilgisi sitemizde toplanmaz. «Öde»ye bastığınızda kısa süre içinde ödeme ekranına yönlendirileceksiniz.',
    cardDetailsTitle: 'Ödeme bilgileri',
    cardholderName: 'Kart Sahibi Adı *',
    cardNumber: 'Kart Numarası *',
    cardExpiry: 'Son Kullanma (AA/YY) *',
    cardCvc: 'CVC *',
    termsLinkText: 'Şartlar & Koşullar',
    termsCheckboxLead: '',
    termsCheckboxTrail: '’ı okudum ve kabul ediyorum.',
    distanceSalesAgreementLinkText: 'Mesafeli Satış Sözleşmesi',
    distanceSalesAgreementLead: '',
    distanceSalesAgreementMiddle: ' ve ',
    distanceSalesAgreementLinkText2: 'Şartlar ve Koşullar',
    distanceSalesAgreementTrail: ' okudum, anladım ve kabul ediyorum.',
    whatsappOptInLabel: "Rezervasyon onayım, bilet görselim, tur hatırlatmaları ve sefer duyuruları (hava durumu, saat değişikliği) WhatsApp üzerinden bana gönderilsin.",
    back: 'Geri',
    backAria: 'Önceki adıma dön',
    closeAria: 'Kapat',
    continue: 'Devam',
    toPayment: 'Öde',
    confirmCashReservation: 'Rezervasyonu Onayla',
    processing: 'İşleniyor…',
    pay: 'ÖDE',
    payAria: 'Öde',
    capacityClassShortage: () =>
      'Bu sınıf için yeterli kapasite yok. Başka sınıf seçin veya kişi sayısını azaltın.',
    serverError: (status) =>
      `Sunucu hata döndü (${status}). Lütfen tekrar deneyin veya destek ile iletişime geçin.`,
    bookingSaveFailed: (status) => `Rezervasyon kaydedilemedi (${status}).`,
    invalidServerResponse: 'Sunucu yanıtı geçersiz. Lütfen tekrar deneyin.',
    connectionError: 'Bağlantı hatası. Lütfen tekrar deneyin.',
    doneReturnToTour: 'Tura Dön',
    paymentSuccessTitle: 'Rezervasyonunuz onaylandı',
    refLabel: 'Rezervasyon no',
    sheetTour: 'Tur',
    sheetDate: 'Tarih',
    sheetClass: 'Sınıf',
    sheetTotal: 'Toplam',
    ticketFootnote:
      'Biletinizi aşağıdan anında görüntüleyebilir veya e-postanızdaki PDF ekinde saklayabilirsiniz.',
    viewTicket: 'Biletimi Görüntüle',
    manageBookingHintBefore: 'Biletinizi görmek için ',
    manageBookingLink: 'Rezervasyonumu Yönet',
    manageBookingHintAfter: ' sayfasına gidip e-postanızı girin.',
    modalTitle: 'Rezervasyon',
    modalCloseAria: 'Rezervasyonu kapat',
    pageFactsHeading: 'Temel bilgiler',
    pageAboutHeading: 'Tur hakkında',
    pageStartTime: 'Kalkış saati',
    pageReturnTime: 'Dönüş saati',
    pageDetailsHeading: 'Menü ve tur detayı',
    stepProgressAria: (step, max) => `Adım ${step} / ${max}`,
    savingReservation: 'Rezervasyonunuz kaydediliyor…',
    close: 'Kapat',
    stepLoadError: 'Adım bileşeni yüklenemedi. Sayfayı yenileyin.',
    paymentSummaryTitle: 'Ödeme Özeti',
    paymentSummarySubtitle: 'Toplam fiyat ve şimdi ödeyeceğiniz tutar',
    paymentTotalPrice: 'Toplam fiyat',
    paymentDueNow: 'Şimdi ödenecek tutar',
    depositBadge: (percent) => `%${percent} kapora`,
    paymentRemainingTourDay: 'Kalan — kapıda ödeyin',
    selectClassButton: 'Seçiniz',
    selectClassAriaPickLoca: (classLabel) => `${classLabel} seç, loca seçin`,
    selectClassAriaContinue: (classLabel) => `${classLabel} seç ve devam et`,
    classAriaAvailable: 'Müsait',
    classAriaInsufficient: 'Kapasite yetersiz',
    classAriaFull: 'Dolu',
    classAriaClosed: 'Kapalı',
    calendarDayAria: (dayNum, isoDate, pricePart) => `${dayNum} ${isoDate}${pricePart}`,
    validation: {
      firstName: 'Ad zorunludur.',
      lastName: 'Soyad zorunludur.',
      emailRequired: 'E-posta zorunludur.',
      emailInvalid: 'Geçerli bir e-posta adresi giriniz.',
      phoneRequired: 'Telefon zorunludur.',
      phoneInvalid: 'Geçerli bir telefon numarası giriniz.',
      travelerFirst: 'Ad zorunludur.',
      travelerLast: 'Soyad zorunludur.',
      mealPreference: 'Yemek tercihi zorunludur.',
      gender: 'Cinsiyet seçimi zorunludur.',
      cardNumber: 'Geçerli bir kart numarası giriniz.',
      cardExpiry: 'Geçerli bir son kullanma tarihi giriniz.',
      cardCvc: 'Geçerli bir güvenlik kodu giriniz.',
      cardHolderName: 'Kart sahibinin adı zorunludur.',
    },
  },
  en: {
    locale: 'en',
    numberLocale: NUMBER_LOCALE.en,
    firstClassLoca: {
      ariaGroup: 'First Class booth selection',
      taken: 'Taken',
      selected: 'Selected',
      yourBooth: 'Your booth',
      available: 'Available',
      selectedIconAria: 'Selected',
      current: 'Current',
      availableBadge: 'Available',
      twoPerson: '2 guests',
      bowRowLabel: 'Bow · Row 1',
      row2Label: 'Row 2',
      selectedOfRequired: (s, r) => `${s} / ${r} booths selected`,
    },
    rulesTitleFallback: 'Booking information',
    bookingRulesToggle: 'Booking rules',
    guestCountTitle: 'Date',
    guestCountSuffix: 'guests',
    adult: 'Adult',
    adultAge: 'Ages 11–99',
    child: 'Child',
    childAge: 'Ages 6–10',
    baby: 'Infant',
    babyAge: 'Ages 0–5',
    ariaDecAdult: 'Decrease adults',
    ariaIncAdult: 'Increase adults',
    ariaDecChild: 'Decrease children',
    ariaIncChild: 'Increase children',
    ariaDecBaby: 'Decrease infants',
    ariaIncBaby: 'Increase infants',
    maxGuestsError: (max) => `You can select up to ${max} guests.`,
    selectDateTitle: 'Choose a date',
    prevMonthAria: 'Previous month',
    nextMonthAria: 'Next month',
    nextYearAria: 'Next year',
    selectMonthAria: 'Select month',
    selectYearAria: 'Select year',
    weekdaysShort: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    classSelectTitle: 'Choose a class',
    extrasTitle: 'Extras',
    extraPerPersonSuffix: 'per person',
    extraTotalSuffix: 'total',
    extraNoteDefaultLabel: 'Additional info',
    extrasDoneButton: 'Done',
    extrasSkipButton: 'No extras, thanks',
    extrasSummaryNone: 'Tap to see extras',
    selectLocaFirstHint: 'Select your booths first',
    extraQuantityLabel: 'For how many people?',
    decreaseAria: 'Decrease',
    increaseAria: 'Increase',
    extrasSummarySelected: (n) => `${n} extra${n === 1 ? '' : 's'} selected`,
    bungalowTwoPersonOdd:
      'Booth beds in this area are for two guests. Bookings with an odd number of guests are not available.',
    statusFull: 'FULL',
    statusClosed: 'CLOSED',
    statusInsufficientCap: 'NOT ENOUGH SPACE',
    remainingAfterBookings: (cap) => `${cap} spots left after current bookings`,
    quotaFullThisDate: 'No availability left on this date',
    lastNSpots: (n) => `Only ${n} left`,
    selectedBadge: 'SELECTED',
    selectedButtonLabel: 'Selected',
    perPersonSlashSuffix: '/person',
    adultPriceLine: (d, p) => `Adult (${d}): ${p} ₺`,
    remainingSpots: (cap) => `${cap} spots left`,
    insufficientCapLine: () =>
      'Not enough space for your party size. Choose another class or reduce the number of guests.',
    firstClassAdultsOnly: 'First class is for guests aged 16 and over only.',
    classCapacityShortage: () =>
      'Not enough capacity in this class. Choose another class or reduce the number of guests.',
    singlePriceCapacityShortage:
      "There aren't enough places left on this date for your group. Choose another date or reduce the number of guests.",
    privateTourSubmitCta: 'Send booking request',
    privateTourGroupPriceLabel: 'Group price',
    privateTourPaymentLabel: 'Payment',
    privateTourPaymentValue: 'After confirmation',
    privateTourSuccessTitle: 'Request received',
    privateTourSuccessBody: "We've received your private tour request. Our team will check availability and contact you shortly. No payment is taken at this stage; a summary has been sent to your email.",
    boatSelectTitle: 'Choose a boat',
    boatRecommendedBadge: "Captain's pick",
    boatDetails: 'Details',
    boatDetailsAria: (name) => `${name}: boat details`,
    continueWithBoat: (name) => `Continue with ${name}`,
    boatCabins: (n) => `${n} ${n === 1 ? 'cabin' : 'cabins'}`,
    boatGuests: (n) => `${n} ${n === 1 ? 'guest' : 'guests'}`,
    boatWc: (n) => `${n} WC`,
    boatCapacityShort: (n) => `Takes up to ${n} guests`,
    boatUnavailableOnDate: 'Not available on this date',
    boatNoneAvailable: 'No boat is available for the date and group size you chose. Please go back and change the date or the number of guests.',
    boatAmenitiesTitle: 'On board',
    boatSpecsTitle: 'Specifications',
    boatSpecBuildYear: 'Year built',
    boatSpecCapacity: 'Guest capacity',
    boatSpecCabins: 'Cabins',
    boatSpecWc: 'WC',
    boatSpecLength: 'Length',
    boatSpecCrew: 'Captain and crew',
    boatAllPhotos: (n) => `See all photos (+${n})`,
    boatPhotoAlt: (name, i) => `${name}, photo ${i}`,
    boatPhotoPrev: 'Previous photo',
    boatPhotoNext: 'Next photo',
    boatSelectedAria: 'Selected boat',
    boatChoose: 'Choose this boat',
    locaSelectTitle: 'Booth selection',
    locaSelectAria: 'First Class booth selection',
    summaryTitle: 'Reservation summary',
    tourOverlayLabel: 'Boat tour',
    labelDate: 'Date',
    labelClass: 'Class',
    labelParticipants: 'Guests',
    labelUnitPrice: 'Unit price',
    peopleCount: (n) => (n === 1 ? '1 guest' : `${n} guests`),
    totalLabel: 'Total',
    dueNowLabel: 'Pay now',
    payDepositNowLabel: (percent) => `Pay ${percent}% deposit now`,
    payRemainingAtDoorLabel: 'Remaining — pay at boarding',
    formHeadingSr: 'Your details',
    yourDetailsTitle: 'Details',
    labelFirstName: 'First name *',
    labelLastName: 'Last name *',
    labelEmail: 'Email *',
    labelPhone: 'Phone *',
    labelNote: 'Special requests (optional)',
    pickupLabel: 'Pick-up / meeting point',
    pickupAria: 'Select meeting point',
    ticketDeliveryNotice: 'Your ticket details will be sent by SMS and email at no charge.',
    otherGuestsTitle: 'Other guests',
    otherGuestsHint: 'Please enter details for your other guests.',
    labelMealPreference: 'Meal preference *',
    mealPreferenceAriaSuffix: 'meal preference',
    mealFallbackTitle: 'Meal preference',
    labelGenderPrimary: 'Gender',
    labelGender: 'Gender',
    genderMale: 'Male',
    genderFemale: 'Female',
    genderAriaSuffix: 'gender',
    infantGenderLabel: (index) => `Infant ${index}`,
    allMaleBlocked: 'To complete your booking, at least one guest must be marked as female.',
    paymentInfoTitle: 'Payment details',
    payNowSummary: (amount, percent) => `Pay now: ${amount} ₺ (${percent}%)`,
    remainingPayTourDay: (amount) => `Remaining: ${amount} ₺ (pay on tour day)`,
    testModeTitle: 'Test mode active',
    testModePageBeforePay: 'Even with the virtual POS disabled, you can complete a booking with the ',
    testModePageAfterPay: ' button below to test data and email flow.',
    testModeModalBeforePay: 'Even with the virtual POS disabled, you can use ',
    testModeModalAfterPay: ' on this screen to create a test booking.',
    nestpayRedirectTitle: 'Secure payment',
    nestpayRedirectBody:
      'You will complete payment on your bank’s secure page; card details are not collected on this site. After you tap Pay, you will be redirected to the payment screen.',
    cardDetailsTitle: 'Payment details',
    cardholderName: 'Name on card *',
    cardNumber: 'Card number *',
    cardExpiry: 'Expiry (MM/YY) *',
    cardCvc: 'CVC *',
    termsLinkText: 'Terms & Conditions',
    termsCheckboxLead: 'I have read and accept the ',
    termsCheckboxTrail: '.',
    distanceSalesAgreementLinkText: 'Distance Sales Agreement',
    distanceSalesAgreementLead: 'I have read, understood and accept the ',
    distanceSalesAgreementMiddle: ' and ',
    distanceSalesAgreementLinkText2: 'Terms and Conditions',
    distanceSalesAgreementTrail: '.',
    whatsappOptInLabel: "Send my booking confirmation, ticket image, tour reminders and trip updates (weather, time changes) to me on WhatsApp.",
    back: 'Back',
    backAria: 'Go to previous step',
    closeAria: 'Close',
    continue: 'Continue',
    toPayment: 'Pay',
    confirmCashReservation: 'Confirm reservation',
    processing: 'Processing…',
    pay: 'PAY',
    payAria: 'Pay',
    capacityClassShortage: () =>
      'Not enough capacity in this class. Choose another class or reduce the number of guests.',
    serverError: (status) =>
      `The server returned an error (${status}). Please try again or contact support.`,
    bookingSaveFailed: (status) => `Could not save your booking (${status}).`,
    invalidServerResponse: 'Invalid server response. Please try again.',
    connectionError: 'Connection error. Please try again.',
    doneReturnToTour: 'Back to tour',
    paymentSuccessTitle: 'Your booking is confirmed',
    refLabel: 'Booking no.',
    sheetTour: 'Tour',
    sheetDate: 'Date',
    sheetClass: 'Class',
    sheetTotal: 'Total',
    ticketFootnote: 'View your ticket below or keep the PDF attached to your email.',
    viewTicket: 'View my ticket',
    manageBookingHintBefore: 'To view your ticket, go to ',
    manageBookingLink: 'Manage my booking',
    manageBookingHintAfter: ' and enter your email.',
    modalTitle: 'Book',
    modalCloseAria: 'Close booking',
    pageFactsHeading: 'At a glance',
    pageAboutHeading: 'About this tour',
    pageStartTime: 'Departure',
    pageReturnTime: 'Return',
    pageDetailsHeading: 'Menu and tour details',
    stepProgressAria: (step, max) => `Step ${step} of ${max}`,
    savingReservation: 'Saving your booking…',
    close: 'Close',
    stepLoadError: 'Could not load this step. Please refresh the page.',
    paymentSummaryTitle: 'Payment summary',
    paymentSummarySubtitle: 'Total price and amount due now',
    paymentTotalPrice: 'Total price',
    paymentDueNow: 'Amount due now',
    depositBadge: (percent) => `${percent}% deposit`,
    paymentRemainingTourDay: 'Remaining — pay at boarding',
    selectClassButton: 'Select',
    selectClassAriaPickLoca: (classLabel) => `Select ${classLabel}, choose booths`,
    selectClassAriaContinue: (classLabel) => `Select ${classLabel} and continue`,
    classAriaAvailable: 'Available',
    classAriaInsufficient: 'Insufficient capacity',
    classAriaFull: 'Full',
    classAriaClosed: 'Closed',
    calendarDayAria: (dayNum, isoDate, pricePart) => `${dayNum} ${isoDate}${pricePart}`,
    validation: {
      firstName: 'First name is required.',
      lastName: 'Last name is required.',
      emailRequired: 'Email is required.',
      emailInvalid: 'Please enter a valid email address.',
      phoneRequired: 'Phone is required.',
      phoneInvalid: 'Please enter a valid phone number.',
      travelerFirst: 'First name is required.',
      travelerLast: 'Last name is required.',
      mealPreference: 'Meal preference is required.',
      gender: 'Gender selection is required.',
      cardNumber: 'Please enter a valid card number.',
      cardExpiry: 'Please enter a valid expiry date.',
      cardCvc: 'Please enter a valid security code.',
      cardHolderName: 'Cardholder name is required.',
    },
  },
  de: {
    locale: 'de',
    numberLocale: NUMBER_LOCALE.de,
    firstClassLoca: {
      ariaGroup: 'First-Class-Logenwahl',
      taken: 'Belegt',
      selected: 'Ausgewählt',
      yourBooth: 'Ihre Loge',
      available: 'Frei',
      selectedIconAria: 'Ausgewählt',
      current: 'Aktuell',
      availableBadge: 'Frei',
      twoPerson: '2 Personen',
      bowRowLabel: 'Bug · Reihe 1',
      row2Label: 'Reihe 2',
      selectedOfRequired: (s, r) => `${s} / ${r} Logen gewählt`,
    },
    rulesTitleFallback: 'Buchungsinformationen',
    bookingRulesToggle: 'Buchungsregeln',
    guestCountTitle: 'Datum',
    guestCountSuffix: 'Personen',
    adult: 'Erwachsene',
    adultAge: '11–99 Jahre',
    child: 'Kind',
    childAge: '6–10 Jahre',
    baby: 'Baby',
    babyAge: '0–5 Jahre',
    ariaDecAdult: 'Erwachsene verringern',
    ariaIncAdult: 'Erwachsene erhöhen',
    ariaDecChild: 'Kinder verringern',
    ariaIncChild: 'Kinder erhöhen',
    ariaDecBaby: 'Babys verringern',
    ariaIncBaby: 'Babys erhöhen',
    maxGuestsError: (max) => `Sie können maximal ${max} Personen auswählen.`,
    selectDateTitle: 'Datum wählen',
    prevMonthAria: 'Vorheriger Monat',
    nextMonthAria: 'Nächster Monat',
    nextYearAria: 'Nächstes Jahr',
    selectMonthAria: 'Monat auswählen',
    selectYearAria: 'Jahr auswählen',
    weekdaysShort: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
    classSelectTitle: 'Klasse wählen',
    extrasTitle: 'Extras',
    extraPerPersonSuffix: 'pro Person',
    extraTotalSuffix: 'gesamt',
    extraNoteDefaultLabel: 'Zusätzliche Angabe',
    extrasDoneButton: 'Fertig',
    extrasSkipButton: 'Keine Extras',
    extrasSummaryNone: 'Zum Anzeigen der Extras tippen',
    selectLocaFirstHint: 'Wählen Sie zuerst Ihre Logen',
    extraQuantityLabel: 'Für wie viele Personen?',
    decreaseAria: 'Verringern',
    increaseAria: 'Erhöhen',
    extrasSummarySelected: (n) => `${n} Extra${n === 1 ? '' : 's'} ausgewählt`,
    bungalowTwoPersonOdd:
      'Die Kabinenbetten in diesem Bereich sind für zwei Personen. Buchungen mit ungerader Personenzahl sind nicht möglich.',
    statusFull: 'AUSGEBUCHT',
    statusClosed: 'GESCHLOSSEN',
    statusInsufficientCap: 'ZU WENIG PLATZ',
    remainingAfterBookings: (cap) => `Nach aktuellen Buchungen noch ${cap} Plätze`,
    quotaFullThisDate: 'Für dieses Datum ist kein Kontingent mehr frei',
    lastNSpots: (n) => `Nur noch ${n} Plätze`,
    selectedBadge: 'GEWÄHLT',
    selectedButtonLabel: 'Ausgewählt',
    perPersonSlashSuffix: '/Person',
    adultPriceLine: (d, p) => `Erwachsene (${d}): ${p} ₺`,
    remainingSpots: (cap) => `Noch ${cap} Plätze`,
    insufficientCapLine: () =>
      'Für Ihre Personenzahl ist nicht genug Platz. Wählen Sie eine andere Klasse oder reduzieren Sie die Gästezahl.',
    firstClassAdultsOnly: 'First Class ist nur für Gäste ab 16 Jahren.',
    classCapacityShortage: () =>
      'In dieser Klasse reicht die Kapazität nicht. Wählen Sie eine andere Klasse oder reduzieren Sie die Personenzahl.',
    singlePriceCapacityShortage:
      'Für dieses Datum sind nicht mehr genügend Plätze für Ihre Gruppe frei. Bitte wählen Sie ein anderes Datum oder reduzieren Sie die Personenzahl.',
    privateTourSubmitCta: 'Buchungsanfrage senden',
    privateTourGroupPriceLabel: 'Gruppenpreis',
    privateTourPaymentLabel: 'Zahlung',
    privateTourPaymentValue: 'Nach Bestätigung',
    privateTourSuccessTitle: 'Anfrage erhalten',
    privateTourSuccessBody: 'Wir haben Ihre Anfrage für eine Privattour erhalten. Unser Team prüft die Verfügbarkeit und meldet sich in Kürze bei Ihnen. In diesem Schritt wird keine Zahlung erhoben; eine Zusammenfassung wurde an Ihre E-Mail gesendet.',
    boatSelectTitle: 'Yacht wählen',
    boatRecommendedBadge: 'Empfehlung des Kapitäns',
    boatDetails: 'Details',
    boatDetailsAria: (name) => `Details zur Yacht ${name}`,
    continueWithBoat: (name) => `Weiter mit ${name}`,
    boatCabins: (n) => `${n} ${n === 1 ? 'Kabine' : 'Kabinen'}`,
    boatGuests: (n) => `${n} ${n === 1 ? 'Gast' : 'Gäste'}`,
    boatWc: (n) => `${n} WC`,
    boatCapacityShort: (n) => `Bis zu ${n} Gäste`,
    boatUnavailableOnDate: 'An diesem Datum nicht verfügbar',
    boatNoneAvailable: 'Für das gewählte Datum und die Personenzahl ist keine Yacht verfügbar. Bitte gehen Sie zurück und ändern Sie Datum oder Personenzahl.',
    boatAmenitiesTitle: 'Ausstattung an Bord',
    boatSpecsTitle: 'Technische Daten',
    boatSpecBuildYear: 'Baujahr',
    boatSpecCapacity: 'Kapazität',
    boatSpecCabins: 'Kabinen',
    boatSpecWc: 'WC',
    boatSpecLength: 'Länge',
    boatSpecCrew: 'Kapitän und Crew',
    boatAllPhotos: (n) => `Alle Fotos ansehen (+${n})`,
    boatPhotoAlt: (name, i) => `${name}, Foto ${i}`,
    boatPhotoPrev: 'Vorheriges Foto',
    boatPhotoNext: 'Nächstes Foto',
    boatSelectedAria: 'Ausgewählte Yacht',
    boatChoose: 'Diese Yacht wählen',
    locaSelectTitle: 'Logenwahl',
    locaSelectAria: 'First-Class-Logenwahl',
    summaryTitle: 'Reservierungsübersicht',
    tourOverlayLabel: 'Bootstour',
    labelDate: 'Datum',
    labelClass: 'Klasse',
    labelParticipants: 'Teilnehmende',
    labelUnitPrice: 'Stückpreis',
    peopleCount: (n) => (n === 1 ? '1 Person' : `${n} Personen`),
    totalLabel: 'Gesamt',
    dueNowLabel: 'Jetzt zu zahlen',
    payDepositNowLabel: (percent) => `${percent}% Anzahlung — jetzt zahlen`,
    payRemainingAtDoorLabel: 'Rest — vor Ort zahlen',
    formHeadingSr: 'Ihre Angaben',
    yourDetailsTitle: 'Angaben',
    labelFirstName: 'Vorname *',
    labelLastName: 'Nachname *',
    labelEmail: 'E-Mail *',
    labelPhone: 'Telefon *',
    labelNote: 'Sonderwünsche (optional)',
    pickupLabel: 'Abhol-/Treffpunkt',
    pickupAria: 'Treffpunkt wählen',
    ticketDeliveryNotice: 'Ihre Ticketdaten werden kostenlos per SMS und E-Mail gesendet.',
    otherGuestsTitle: 'Weitere Gäste',
    otherGuestsHint: 'Bitte füllen Sie die Daten der weiteren Gäste aus.',
    labelMealPreference: 'Menüwunsch *',
    mealPreferenceAriaSuffix: 'Menüwunsch',
    mealFallbackTitle: 'Menüwunsch',
    labelGenderPrimary: 'Geschlecht',
    labelGender: 'Geschlecht',
    genderMale: 'Herr',
    genderFemale: 'Frau',
    genderAriaSuffix: 'Geschlecht',
    infantGenderLabel: (index) => `Baby ${index}`,
    allMaleBlocked: 'Zur Buchungsabschluss muss mindestens eine Person als weiblich angegeben werden.',
    paymentInfoTitle: 'Zahlungsdaten',
    payNowSummary: (amount, percent) => `Jetzt zahlen: ${amount} ₺ (${percent}%)`,
    remainingPayTourDay: (amount) => `Rest: ${amount} ₺ (zahlbar am Tourtag)`,
    testModeTitle: 'Testmodus aktiv',
    testModePageBeforePay: 'Auch wenn das virtuelle POS deaktiviert ist, können Sie mit der Schaltfläche ',
    testModePageAfterPay: ' unten eine Buchung testen und Daten-/E-Mail-Flow prüfen.',
    testModeModalBeforePay: 'Auch wenn das virtuelle POS deaktiviert ist, können Sie hier mit ',
    testModeModalAfterPay: ' eine Testbuchung anlegen.',
    nestpayRedirectTitle: 'Sichere Zahlung',
    nestpayRedirectBody:
      'Die Zahlung erfolgt auf der sicheren Seite Ihrer Bank; Kartendaten werden auf dieser Website nicht erfasst. Nach „Bezahlen“ werden Sie zur Zahlungsseite weitergeleitet.',
    cardDetailsTitle: 'Zahlungsdetails',
    cardholderName: 'Name auf der Karte *',
    cardNumber: 'Kartennummer *',
    cardExpiry: 'Gültig bis (MM/JJ) *',
    cardCvc: 'CVC *',
    termsLinkText: 'AGB',
    termsCheckboxLead: 'Ich habe die ',
    termsCheckboxTrail: ' gelesen und akzeptiere sie.',
    distanceSalesAgreementLinkText: 'Fernabsatzvertrag',
    distanceSalesAgreementLead: 'Ich habe den ',
    distanceSalesAgreementMiddle: ' und die ',
    distanceSalesAgreementLinkText2: 'Allgemeinen Geschäftsbedingungen',
    distanceSalesAgreementTrail: ' gelesen, verstanden und akzeptiere sie.',
    whatsappOptInLabel: "Buchungsbestätigung, Ticketbild, Tour-Erinnerungen und Fahrtinfos (Wetter, Zeitänderungen) per WhatsApp an mich senden.",
    back: 'Zurück',
    backAria: 'Zum vorherigen Schritt',
    closeAria: 'Schließen',
    continue: 'Weiter',
    toPayment: 'Zahlen',
    confirmCashReservation: 'Reservierung bestätigen',
    processing: 'Wird verarbeitet…',
    pay: 'ZAHLEN',
    payAria: 'Zahlen',
    capacityClassShortage: () =>
      'In dieser Klasse reicht die Kapazität nicht. Wählen Sie eine andere Klasse oder reduzieren Sie die Personenzahl.',
    serverError: (status) =>
      `Der Server hat einen Fehler zurückgegeben (${status}). Bitte versuchen Sie es erneut oder kontaktieren Sie den Support.`,
    bookingSaveFailed: (status) => `Buchung konnte nicht gespeichert werden (${status}).`,
    invalidServerResponse: 'Ungültige Serverantwort. Bitte versuchen Sie es erneut.',
    connectionError: 'Verbindungsfehler. Bitte versuchen Sie es erneut.',
    doneReturnToTour: 'Zurück zur Tour',
    paymentSuccessTitle: 'Ihre Buchung ist bestätigt',
    refLabel: 'Buchungsnr.',
    sheetTour: 'Tour',
    sheetDate: 'Datum',
    sheetClass: 'Klasse',
    sheetTotal: 'Gesamt',
    ticketFootnote: 'Sehen Sie Ihr Ticket unten oder speichern Sie den PDF-Anhang Ihrer E-Mail.',
    viewTicket: 'Ticket anzeigen',
    manageBookingHintBefore: 'Um Ihr Ticket zu sehen, öffnen Sie ',
    manageBookingLink: 'Buchung verwalten',
    manageBookingHintAfter: ' und geben Sie Ihre E-Mail ein.',
    modalTitle: 'Buchung',
    modalCloseAria: 'Buchung schließen',
    pageFactsHeading: 'Auf einen Blick',
    pageAboutHeading: 'Über die Tour',
    pageStartTime: 'Abfahrt',
    pageReturnTime: 'Rückkehr',
    pageDetailsHeading: 'Menü und Tourdetails',
    stepProgressAria: (step, max) => `Schritt ${step} von ${max}`,
    savingReservation: 'Ihre Buchung wird gespeichert…',
    close: 'Schließen',
    stepLoadError: 'Dieser Schritt konnte nicht geladen werden. Bitte laden Sie die Seite neu.',
    paymentSummaryTitle: 'Zahlungsübersicht',
    paymentSummarySubtitle: 'Gesamtpreis und jetzt fälliger Betrag',
    paymentTotalPrice: 'Gesamtpreis',
    paymentDueNow: 'Jetzt fälliger Betrag',
    depositBadge: (percent) => `${percent}% Anzahlung`,
    paymentRemainingTourDay: 'Rest — vor Ort zahlen',
    selectClassButton: 'Wählen',
    selectClassAriaPickLoca: (classLabel) => `${classLabel} wählen, Logen wählen`,
    selectClassAriaContinue: (classLabel) => `${classLabel} wählen und fortfahren`,
    classAriaAvailable: 'Verfügbar',
    classAriaInsufficient: 'Kapazität nicht ausreichend',
    classAriaFull: 'Ausgebucht',
    classAriaClosed: 'Geschlossen',
    calendarDayAria: (dayNum, isoDate, pricePart) => `${dayNum} ${isoDate}${pricePart}`,
    validation: {
      firstName: 'Vorname ist erforderlich.',
      lastName: 'Nachname ist erforderlich.',
      emailRequired: 'E-Mail ist erforderlich.',
      emailInvalid: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.',
      phoneRequired: 'Telefon ist erforderlich.',
      phoneInvalid: 'Bitte geben Sie eine gültige Telefonnummer ein.',
      travelerFirst: 'Vorname ist erforderlich.',
      travelerLast: 'Nachname ist erforderlich.',
      mealPreference: 'Menüwunsch ist erforderlich.',
      gender: 'Geschlechtsauswahl ist erforderlich.',
      cardNumber: 'Bitte geben Sie eine gültige Kartennummer ein.',
      cardExpiry: 'Bitte geben Sie ein gültiges Ablaufdatum ein.',
      cardCvc: 'Bitte geben Sie einen gültigen Sicherheitscode ein.',
      cardHolderName: 'Name des Karteninhabers ist erforderlich.',
    },
  },
  ru: {
    locale: 'ru',
    numberLocale: NUMBER_LOCALE.ru,
    firstClassLoca: {
      ariaGroup: 'Выбор ложи First Class',
      taken: 'Занято',
      selected: 'Выбрано',
      yourBooth: 'Ваша ложа',
      available: 'Свободно',
      selectedIconAria: 'Выбрано',
      current: 'Текущее',
      availableBadge: 'Свободно',
      twoPerson: 'На 2 чел.',
      bowRowLabel: 'Нос судна · Ряд 1',
      row2Label: 'Ряд 2',
      selectedOfRequired: (s, r) => `Выбрано лож: ${s} / ${r}`,
    },
    rulesTitleFallback: 'Информация о бронировании',
    bookingRulesToggle: 'Правила бронирования',
    guestCountTitle: 'Дата',
    guestCountSuffix: 'чел.',
    adult: 'Взрослый',
    adultAge: '11–99 лет',
    child: 'Ребёнок',
    childAge: '6–10 лет',
    baby: 'Младенец',
    babyAge: '0–5 лет',
    ariaDecAdult: 'Уменьшить число взрослых',
    ariaIncAdult: 'Увеличить число взрослых',
    ariaDecChild: 'Уменьшить число детей',
    ariaIncChild: 'Увеличить число детей',
    ariaDecBaby: 'Уменьшить число младенцев',
    ariaIncBaby: 'Увеличить число младенцев',
    maxGuestsError: (max) => `Можно выбрать не более ${max} человек.`,
    selectDateTitle: 'Выберите дату',
    prevMonthAria: 'Предыдущий месяц',
    nextMonthAria: 'Следующий месяц',
    nextYearAria: 'Следующий год',
    selectMonthAria: 'Выберите месяц',
    selectYearAria: 'Выберите год',
    weekdaysShort: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    classSelectTitle: 'Выбор класса',
    extrasTitle: 'Дополнительно',
    extraPerPersonSuffix: 'за человека',
    extraTotalSuffix: 'итого',
    extraNoteDefaultLabel: 'Дополнительная информация',
    extrasDoneButton: 'Готово',
    extrasSkipButton: 'Без дополнений',
    extrasSummaryNone: 'Нажмите, чтобы увидеть дополнения',
    selectLocaFirstHint: 'Сначала выберите ложи',
    extraQuantityLabel: 'На сколько человек?',
    decreaseAria: 'Уменьшить',
    increaseAria: 'Увеличить',
    extrasSummarySelected: (n) => `Выбрано дополнений: ${n}`,
    bungalowTwoPersonOdd:
      'Места в этой зоне рассчитаны на 2 человек. Бронирование с нечётным числом гостей недоступно.',
    statusFull: 'ЗАНЯТО',
    statusClosed: 'ЗАКРЫТО',
    statusInsufficientCap: 'НЕДОСТАТОЧНО МЕСТ',
    remainingAfterBookings: (cap) => `Осталось после текущих броней: ${cap} чел.`,
    quotaFullThisDate: 'На эту дату мест не осталось',
    lastNSpots: (n) => `Осталось всего ${n} мест`,
    selectedBadge: 'ВЫБРАНО',
    selectedButtonLabel: 'Выбрано',
    perPersonSlashSuffix: '/чел.',
    adultPriceLine: (d, p) => `Взрослый (${d}): ${p} ₺`,
    remainingSpots: (cap) => `Осталось: ${cap} чел.`,
    insufficientCapLine: () =>
      'Недостаточно мест для выбранного числа гостей. Выберите другой класс или уменьшите число гостей.',
    firstClassAdultsOnly: 'В First Class принимаются только гости старше 16 лет.',
    classCapacityShortage: () =>
      'Недостаточно мест в этом классе. Выберите другой класс или уменьшите число гостей.',
    singlePriceCapacityShortage:
      'На эту дату недостаточно свободных мест для вашей группы. Выберите другую дату или уменьшите количество гостей.',
    privateTourSubmitCta: 'Отправить запрос на бронирование',
    privateTourGroupPriceLabel: 'Цена за группу',
    privateTourPaymentLabel: 'Оплата',
    privateTourPaymentValue: 'После подтверждения',
    privateTourSuccessTitle: 'Запрос получен',
    privateTourSuccessBody: 'Мы получили ваш запрос на индивидуальный тур. Наша команда проверит наличие мест и скоро свяжется с вами. На этом этапе оплата не взимается; сводка отправлена на вашу почту.',
    boatSelectTitle: 'Выберите яхту',
    boatRecommendedBadge: 'Выбор капитана',
    boatDetails: 'Подробнее',
    boatDetailsAria: (name) => `Яхта «${name}»: подробнее`,
    continueWithBoat: (name) => `Продолжить с яхтой «${name}»`,
    boatCabins: (n) => `Кают: ${n}`,
    boatGuests: (n) => `Гостей: ${n}`,
    boatWc: (n) => `WC: ${n}`,
    boatCapacityShort: (n) => `Вмещает до ${n} гостей`,
    boatUnavailableOnDate: 'Недоступна в эту дату',
    boatNoneAvailable: 'На выбранную дату и количество гостей нет свободных яхт. Вернитесь назад и измените дату или количество гостей.',
    boatAmenitiesTitle: 'На борту',
    boatSpecsTitle: 'Технические характеристики',
    boatSpecBuildYear: 'Год постройки',
    boatSpecCapacity: 'Вместимость',
    boatSpecCabins: 'Каюты',
    boatSpecWc: 'WC',
    boatSpecLength: 'Длина',
    boatSpecCrew: 'Капитан и экипаж',
    boatAllPhotos: (n) => `Все фото (+${n})`,
    boatPhotoAlt: (name, i) => `Яхта «${name}», фото ${i}`,
    boatPhotoPrev: 'Предыдущее фото',
    boatPhotoNext: 'Следующее фото',
    boatSelectedAria: 'Выбранная яхта',
    boatChoose: 'Выбрать эту яхту',
    locaSelectTitle: 'Выбор ложи',
    locaSelectAria: 'Выбор ложи First Class',
    summaryTitle: 'Итоги бронирования',
    tourOverlayLabel: 'Морская прогулка',
    labelDate: 'Дата',
    labelClass: 'Класс',
    labelParticipants: 'Участники',
    labelUnitPrice: 'Цена за единицу',
    peopleCount: (n) => `${n} чел.`,
    totalLabel: 'Итого',
    dueNowLabel: 'К оплате сейчас',
    payDepositNowLabel: (percent) => `Депозит ${percent}% — оплатить сейчас`,
    payRemainingAtDoorLabel: 'Остаток — оплата на месте',
    formHeadingSr: 'Ваши данные',
    yourDetailsTitle: 'Данные',
    labelFirstName: 'Имя *',
    labelLastName: 'Фамилия *',
    labelEmail: 'Электронная почта *',
    labelPhone: 'Номер телефона *',
    labelNote: 'Аллергии, особые пожелания по питанию или просьбы? (не обязательно)',
    pickupLabel: 'Место встречи / посадки',
    pickupAria: 'Выберите место встречи',
    ticketDeliveryNotice: 'Данные вашего билета будут бесплатно отправлены по SMS и электронной почте.',
    otherGuestsTitle: 'Другие пассажиры',
    otherGuestsHint: 'Заполните данные остальных гостей.',
    labelMealPreference: 'Выбор блюда *',
    mealPreferenceAriaSuffix: 'выбор блюда',
    mealFallbackTitle: 'Выбор блюда',
    labelGenderPrimary: 'Пол',
    labelGender: 'Пол',
    genderMale: 'Мужчина',
    genderFemale: 'Женщина',
    genderAriaSuffix: 'пол',
    infantGenderLabel: (index) => `Младенец ${index}`,
    allMaleBlocked: 'Для завершения бронирования среди пассажиров должна быть хотя бы одна женщина.',
    paymentInfoTitle: 'Информация об оплате',
    payNowSummary: (amount, percent) => `Оплатить сейчас: ${amount} ₺ (${percent}%)`,
    remainingPayTourDay: (amount) => `Остаток: ${amount} ₺ (оплата в день тура)`,
    testModeTitle: 'Активен тестовый режим',
    testModePageBeforePay: 'Даже при отключённом виртуальном POS вы можете создать бронирование кнопкой ',
    testModePageAfterPay: ' ниже, чтобы протестировать данные и e-mail рассылку.',
    testModeModalBeforePay: 'Даже при отключённом виртуальном POS вы можете использовать ',
    testModeModalAfterPay: ' на этом экране, чтобы создать тестовое бронирование.',
    nestpayRedirectTitle: 'Безопасная оплата',
    nestpayRedirectBody:
      'Оплата завершается на защищённой странице банка; данные карты на нашем сайте не собираются. После нажатия «Оплатить» вы будете перенаправлены на страницу оплаты.',
    cardDetailsTitle: 'Платёжные данные',
    cardholderName: 'Имя владельца карты *',
    cardNumber: 'Номер карты *',
    cardExpiry: 'Срок действия (ММ/ГГ) *',
    cardCvc: 'CVC *',
    termsLinkText: 'Условия использования',
    termsCheckboxLead: 'Я прочитал(а) и принимаю ',
    termsCheckboxTrail: '.',
    distanceSalesAgreementLinkText: 'Договор дистанционной продажи',
    distanceSalesAgreementLead: 'Я прочитал(а), понял(а) и принимаю ',
    distanceSalesAgreementMiddle: ' и ',
    distanceSalesAgreementLinkText2: 'Условия использования',
    distanceSalesAgreementTrail: '.',
    whatsappOptInLabel: "Отправлять мне в WhatsApp подтверждение бронирования, изображение билета, напоминания и новости о рейсе (погода, изменение времени).",
    back: 'Назад',
    backAria: 'Вернуться к предыдущему шагу',
    closeAria: 'Закрыть',
    continue: 'Продолжить',
    toPayment: 'Оплатить',
    confirmCashReservation: 'Подтвердить бронирование',
    processing: 'Обработка…',
    pay: 'ОПЛАТИТЬ',
    payAria: 'Оплатить',
    capacityClassShortage: () =>
      'Недостаточно мест в этом классе. Выберите другой класс или уменьшите число гостей.',
    serverError: (status) =>
      `Сервер вернул ошибку (${status}). Повторите попытку или свяжитесь с поддержкой.`,
    bookingSaveFailed: (status) => `Не удалось сохранить бронирование (${status}).`,
    invalidServerResponse: 'Некорректный ответ сервера. Повторите попытку.',
    connectionError: 'Ошибка соединения. Повторите попытку.',
    doneReturnToTour: 'Назад к туру',
    paymentSuccessTitle: 'Ваше бронирование подтверждено',
    refLabel: 'Номер бронирования',
    sheetTour: 'Тур',
    sheetDate: 'Дата',
    sheetClass: 'Класс',
    sheetTotal: 'Итого',
    ticketFootnote: 'Вы можете посмотреть билет ниже или сохранить PDF-вложение из письма.',
    viewTicket: 'Посмотреть билет',
    manageBookingHintBefore: 'Чтобы увидеть билет, перейдите на страницу ',
    manageBookingLink: 'Управление бронированием',
    manageBookingHintAfter: ' и введите свою электронную почту.',
    modalTitle: 'Бронирование',
    modalCloseAria: 'Закрыть бронирование',
    pageFactsHeading: 'Основная информация',
    pageAboutHeading: 'О туре',
    pageStartTime: 'Время отправления',
    pageReturnTime: 'Время возвращения',
    pageDetailsHeading: 'Меню и детали тура',
    stepProgressAria: (step, max) => `Шаг ${step} из ${max}`,
    savingReservation: 'Сохраняем ваше бронирование…',
    close: 'Закрыть',
    stepLoadError: 'Не удалось загрузить этот шаг. Обновите страницу.',
    paymentSummaryTitle: 'Итоги оплаты',
    paymentSummarySubtitle: 'Общая цена и сумма к оплате сейчас',
    paymentTotalPrice: 'Общая цена',
    paymentDueNow: 'К оплате сейчас',
    depositBadge: (percent) => `Депозит ${percent}%`,
    paymentRemainingTourDay: 'Остаток — оплата на месте',
    selectClassButton: 'Выбрать',
    selectClassAriaPickLoca: (classLabel) => `Выбрать ${classLabel}, выбрать ложу`,
    selectClassAriaContinue: (classLabel) => `Выбрать ${classLabel} и продолжить`,
    classAriaAvailable: 'Доступно',
    classAriaInsufficient: 'Недостаточно мест',
    classAriaFull: 'Занято',
    classAriaClosed: 'Закрыто',
    calendarDayAria: (dayNum, isoDate, pricePart) => `${dayNum} ${isoDate}${pricePart}`,
    validation: {
      firstName: 'Укажите имя.',
      lastName: 'Укажите фамилию.',
      emailRequired: 'Укажите электронную почту.',
      emailInvalid: 'Введите корректный адрес электронной почты.',
      phoneRequired: 'Укажите номер телефона.',
      phoneInvalid: 'Введите корректный номер телефона.',
      travelerFirst: 'Укажите имя.',
      travelerLast: 'Укажите фамилию.',
      mealPreference: 'Выберите блюдо.',
      gender: 'Укажите пол.',
      cardNumber: 'Введите корректный номер карты.',
      cardExpiry: 'Введите корректный срок действия карты.',
      cardCvc: 'Введите корректный код безопасности.',
      cardHolderName: 'Укажите имя владельца карты.',
    },
  },
}

export function getBookingWizardUi(locale: SiteLocale): BookingWizardUi {
  return UI[locale] ?? UI.tr
}

export function isBadgePopular(badge: string | null | undefined): boolean {
  const b = badge?.toLowerCase() ?? ''
  return b.includes('popüler') || b.includes('popular') || b.includes('populär')
}
