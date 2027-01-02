import type { SiteLocale } from './config'

export type YachtUi = {
  locale: SiteLocale
  numberLocale: string
  dateLocale: string
  // Header
  locationInfoAria: (loc: string) => string
  headerDeparture: string
  headerDeposit: (percent: string) => string
  headerRentalDaily: string
  headerRentalOvernight: string
  headerRentalBoth: string
  // Technical specs
  technicalHeading: string
  specBuildYear: string
  specCapacity: string
  specCabins: string
  specWc: string
  specLength: string
  specCrew: string
  specEngine: string
  // Description / gallery
  descriptionHeading: string
  descriptionShowMore: string
  galleryLoadingAria: string
  breadcrumbYachtRental: string
  locationHeadingSuffix: string
  locationEmptyStateMessage: string
  // Route / amenities
  routeHeading: string
  amenitiesHeading: string
  // Policy sections
  preInfoHeading: string
  policyCancelTitle: string
  policyCancelCheckPriceDefault: string
  policyLicenceTitle: string
  policyPetsTitle: string
  policyPaymentMethodsTitle: string
  policyMarinaTitle: string
  // FAQ / optional sections
  relatedToursHeading: string
  relatedYachtsHeading: string
  relatedYachtsPrev: string
  relatedYachtsNext: string
  viewAllYachts: string
  termsNotesHeading: string
  // Yacht card
  cardNoImage: string
  cardFeaturedBadge: string
  cardTypeLabel: string
  cardLocationLabel: string
  cardCapacityLabel: string
  cardBuildYearLabel: string
  cardCabinsLabel: string
  cardLengthLabel: string
  cardViewButton: string
  // yacht type labels
  yachtTypeGulet: string
  yachtTypeMotoryacht: string
  yachtTypeSailing: string
  yachtTypeCatamaran: string
  yachtTypeOther: string
  // Rental list section
  sortButton: string
  filtersButton: string
  noResultsMessage: string
  // Filters sheet
  filtersCloseAria: string
  filtersTitle: string
  filtersTypeTitle: string
  filtersPortTitle: string
  /** Türü belirtilmemiş tekneler. */
  filtersTypeOther: string
  filtersDailyPriceTitle: string
  filtersCapacityTitle: string
  filtersCabinsTitle: string
  filtersClearButton: string
  /** Örn. "Sonuçları göster (45)" — uygula butonundaki canlı sonuç sayısı. */
  filtersApplyButtonWithCount: (n: number) => string
  filterAll: string
  filterUpTo: (amount: string) => string
  filterPeopleRange: (label: string) => string
  filterCabinsRange: (label: string) => string
  // Sort sheet
  sortCloseAria: string
  sortTitle: string
  sortDefault: string
  sortPriceAsc: string
  sortPriceDesc: string
  sortCapacityAsc: string
  sortCapacityDesc: string
  sortCabinsAsc: string
  sortCabinsDesc: string
  // Rental mode tabs
  rentalModeTabsAria: string
  rentalModeDaily: string
  rentalModeOvernight: string
  // Hero badge overlay
  featuresAriaLabel: string
  // Inquiry conversion copy defaults
  defaultInquiryTitle: string
  defaultInquiryCta: string
  defaultTrustBullets: readonly string[]
  defaultNoteTitle: string
  defaultNoteSubtitle: string
  selectFromCalendarFallback: string
  // Inquiry experience
  selectedDayLabel: string
  dailyLabel: string
  startingPriceLabel: string
  overnightTotalLabel: string
  overnightLabel: string
  perNightSuffix: string
  modesClosedWarning: string
  // Inquiry modal
  inquiryModalTitle: string
  modalCloseAria: string
  stepAria: (step: number, max: number) => string
  /** Adım göstergesindeki kısa etiketler (tur rezervasyon sihirbazıyla aynı tarz). */
  step1Label: string
  step2Label: string
  guestCountLabel: string
  decreaseAria: string
  increaseAria: string
  continueButton: string
  // Inquiry form
  validationFirstNameRequired: string
  validationLastNameRequired: string
  validationEmailInvalid: string
  validationPhoneRequired: string
  turnstileRequired: string
  selectDateRequired: string
  selectRangeRequired: string
  submitFailed: string
  connectionError: string
  submitSuccess: string
  summaryTitle: string
  summaryDuration: string
  summaryNights: (n: number) => string
  labelFirstName: string
  labelLastName: string
  labelEmail: string
  labelPhone: string
  labelMessage: string
  step3Label: string
  datesHeading: string
  rangeHeading: string
  pickStartCta: string
  pickEndCta: string
  priceMissingCta: string
  toReviewButton: string
  submitButton: string
  backButton: string
  contactHeading: string
  reviewDetailsHeading: string
  editButton: string
  emailReplyNote: string
  summaryOneDay: string
  priceOnRequest: string
  paymentHeading: string
  paymentNote: string
  sending: string
}

const TR: YachtUi = {
  locale: 'tr',
  numberLocale: 'tr-TR',
  dateLocale: 'tr-TR',
  locationInfoAria: (loc) => `Konum: ${loc}`,
  headerDeparture: 'Kalkış Noktası:',
  headerDeposit: (percent) => `%${percent} kapora ile ayırtın`,
  headerRentalDaily: 'Günlük kiralama',
  headerRentalOvernight: 'Konaklamalı kiralama',
  headerRentalBoth: 'Günlük ve konaklamalı kiralama',
  technicalHeading: 'Teknik özellikler',
  specBuildYear: 'Yapım Yılı',
  specCapacity: 'Yolcu Kapasitesi',
  specCabins: 'Kabin',
  specWc: 'WC',
  specLength: 'Uzunluk',
  specCrew: 'Kaptan ve mürettebat',
  specEngine: 'Motor',
  descriptionHeading: 'Tekne detayları',
  descriptionShowMore: 'Bu tekne hakkında daha fazla bilgi edinin',
  galleryLoadingAria: 'Galeri yükleniyor',
  breadcrumbYachtRental: 'Yat kiralama',
  locationHeadingSuffix: 'YAT KİRALAMA',
  locationEmptyStateMessage: 'Bu lokasyon için henüz yat eklenmemiş.',
  routeHeading: 'Rota önerileri',
  amenitiesHeading: 'Teknedeki olanaklar',
  preInfoHeading: 'Kiralama öncesi bilgiler',
  policyCancelTitle: 'İptal / ödeme politikaları',
  policyCancelCheckPriceDefault: 'Fiyatı kontrol edin',
  policyLicenceTitle: 'Gerekli belge / ehliyet',
  policyPetsTitle: 'Evcil hayvanlar',
  policyPaymentMethodsTitle: 'Charter şirketinin kabul ettiği ödeme yöntemleri',
  policyMarinaTitle: 'Marina hakkında',
  relatedToursHeading: 'Bu tekne için önerilen turlar',
  relatedYachtsHeading: 'Beğenebileceğiniz benzer tekneler',
  relatedYachtsPrev: 'Önceki tekneler',
  relatedYachtsNext: 'Sonraki tekneler',
  viewAllYachts: 'Tüm tekneleri görüntüle',
  termsNotesHeading: 'Şartlar ve notlar',
  cardNoImage: 'Görsel yok',
  cardFeaturedBadge: 'Öne çıkan',
  cardTypeLabel: 'Yat tipi:',
  cardLocationLabel: 'Konum:',
  cardCapacityLabel: 'Yolcu Kapasitesi:',
  cardBuildYearLabel: 'Yapım Yılı:',
  cardCabinsLabel: 'Kabin:',
  cardLengthLabel: 'Uzunluk:',
  cardViewButton: 'Tekneyi görüntüle',
  yachtTypeGulet: 'Gulet',
  yachtTypeMotoryacht: 'Motoryat',
  yachtTypeSailing: 'Yelkenli',
  yachtTypeCatamaran: 'Katamaran',
  yachtTypeOther: 'Yat',
  sortButton: 'Sırala',
  filtersButton: 'Filtreler',
  noResultsMessage: 'Seçtiğiniz filtrelere uygun yat bulunamadı. Filtreleri temizleyip tekrar deneyin.',
  filtersCloseAria: 'Filtreleri kapat',
  filtersTitle: 'Tekneleri filtrele',
  filtersTypeTitle: 'Tekne türü',
  filtersPortTitle: 'Başlangıç limanı',
  filtersTypeOther: 'Diğer',
  filtersDailyPriceTitle: 'Günlük fiyat',
  filtersCapacityTitle: 'Kişi kapasitesi',
  filtersCabinsTitle: 'Kabin sayısı',
  filtersClearButton: 'Filtreleri sıfırla',
  filtersApplyButtonWithCount: (n) => `Sonuçları göster (${n})`,
  filterAll: 'Tümü',
  filterUpTo: (amount) => `${amount}’ye kadar`,
  filterPeopleRange: (label) => `${label} kişi`,
  filterCabinsRange: (label) => `${label} kabin`,
  sortCloseAria: 'Kapat',
  sortTitle: 'Sırala',
  sortDefault: 'Önerilen',
  sortPriceAsc: 'Fiyat: düşükten yükseğe',
  sortPriceDesc: 'Fiyat: yüksekten düşüğe',
  sortCapacityAsc: 'Kapasite: azdan çoğa',
  sortCapacityDesc: 'Kapasite: çoktan aza',
  sortCabinsAsc: 'Kabin: azdan çoğa',
  sortCabinsDesc: 'Kabin: çoktan aza',
  rentalModeTabsAria: 'Kiralama türü',
  rentalModeDaily: 'Günlük',
  rentalModeOvernight: 'Konaklamalı',
  featuresAriaLabel: 'Özellikler',
  defaultInquiryTitle: 'MÜSAİTLİK SORUN',
  defaultInquiryCta: 'MÜSAİTLİK SOR',
  defaultTrustBullets: [
    'Günlük başlangıç fiyatından planlayın',
    'Tercih ettiğiniz tarihi seçin',
    'Ekibimiz size özel dönüş yapar',
  ],
  defaultNoteTitle: 'Bilgilendirme',
  defaultNoteSubtitle:
    'Bu adımda ödeme alınmaz; talebiniz iletilir ve müsaitlik için sizinle iletişime geçilir.',
  selectFromCalendarFallback: 'Takvimden seçim yapın',
  selectedDayLabel: 'Seçilen gün',
  dailyLabel: 'Günlük',
  startingPriceLabel: 'Başlangıç fiyatı:',
  overnightTotalLabel: 'Konaklamalı toplam',
  overnightLabel: 'Konaklamalı',
  perNightSuffix: '/ gece',
  modesClosedWarning:
    'Bu yat için günlük veya konaklamalı talep seçenekleri kapalı. Lütfen içerik yönetiminden en az bir modu açın.',
  inquiryModalTitle: 'Rezervasyon',
  modalCloseAria: 'Kapat',
  stepAria: (step, max) => `Adım ${step} / ${max}`,
  step1Label: 'Kişi Sayısı ve Tarih',
  step2Label: 'Bilgileriniz',
  guestCountLabel: 'Kaç kişi katılacak?',
  decreaseAria: 'Azalt',
  increaseAria: 'Artır',
  continueButton: 'Devam et',
  validationFirstNameRequired: 'Ad gerekli',
  validationLastNameRequired: 'Soyad gerekli',
  validationEmailInvalid: 'Geçerli e-posta girin',
  validationPhoneRequired: 'Geçerli bir telefon numarası girin',
  turnstileRequired: 'Lütfen doğrulama kutusunu işaretleyin.',
  selectDateRequired: 'Lütfen takvimden bir tarih seçin.',
  selectRangeRequired: 'Lütfen geçerli bir konaklama aralığı seçin.',
  submitFailed: 'Gönderim başarısız.',
  connectionError: 'Bağlantı hatası.',
  submitSuccess: 'Talebiniz alındı. En kısa sürede sizinle iletişime geçeceğiz.',
  summaryTitle: 'Tekne kiralama özeti',
  summaryDuration: 'Süre',
  summaryNights: (n) => `${n} gece`,
  labelFirstName: 'Adınız',
  labelLastName: 'Soyadınız',
  labelEmail: 'E-posta adresiniz',
  labelPhone: 'Telefon',
  labelMessage: 'Varsa mesajınız',
  step3Label: 'Kontrol Et ve Gönder',
  datesHeading: 'Tekne kiralama tarihinizi seçin',
  rangeHeading: 'Tekne kiralama tarihlerinizi seçin',
  pickStartCta: 'Devam etmek için başlangıç tarihini seçin',
  pickEndCta: 'Devam etmek için ayrılış tarihini seçin',
  priceMissingCta: 'Bu tarihler için fiyat tanımlı değil',
  toReviewButton: 'Kontrol adımına geç',
  submitButton: 'Rezervasyon talebini gönder',
  backButton: 'Geri',
  contactHeading: 'İletişim bilgileriniz',
  reviewDetailsHeading: 'Bilgileriniz',
  editButton: 'Değiştir',
  emailReplyNote: 'Size bu adresten veya telefonla dönüş yapacağız',
  summaryOneDay: '1 Gün',
  priceOnRequest: 'Talebinize göre bildirilecek',
  paymentHeading: 'Ödeme',
  paymentNote: 'Şu an ödeme alınmaz. Teknenin müsaitliğini kontrol edip sizinle iletişime geçeceğiz.',
  sending: 'Gönderiliyor...',
}

const EN: YachtUi = {
  locale: 'en',
  numberLocale: 'en-US',
  dateLocale: 'en-US',
  locationInfoAria: (loc) => `Location: ${loc}`,
  headerDeparture: 'Departure Point:',
  headerDeposit: (percent) => `Reserve with a ${percent}% deposit`,
  headerRentalDaily: 'Daily rental',
  headerRentalOvernight: 'Overnight rental',
  headerRentalBoth: 'Daily and overnight rental',
  technicalHeading: 'Technical specifications',
  specBuildYear: 'Year built',
  specCapacity: 'Guest capacity',
  specCabins: 'Cabins',
  specWc: 'WC',
  specLength: 'Length',
  specCrew: 'Captain and crew',
  specEngine: 'Engine',
  descriptionHeading: 'Boat details',
  descriptionShowMore: 'Learn more about this boat',
  galleryLoadingAria: 'Loading gallery',
  breadcrumbYachtRental: 'Yacht rental',
  locationHeadingSuffix: 'YACHT RENTAL',
  locationEmptyStateMessage: 'No yachts have been added for this location yet.',
  routeHeading: 'Suggested routes',
  amenitiesHeading: 'Amenities on board',
  preInfoHeading: 'Before you rent',
  policyCancelTitle: 'Cancellation / payment policies',
  policyCancelCheckPriceDefault: 'Check the price',
  policyLicenceTitle: 'Required document / licence',
  policyPetsTitle: 'Pets',
  policyPaymentMethodsTitle: 'Payment methods accepted by the charter company',
  policyMarinaTitle: 'About the marina',
  relatedToursHeading: 'Recommended tours for this boat',
  relatedYachtsHeading: 'Similar boats you may like',
  relatedYachtsPrev: 'Previous boats',
  relatedYachtsNext: 'Next boats',
  viewAllYachts: 'View all boats',
  termsNotesHeading: 'Terms and notes',
  cardNoImage: 'No image',
  cardFeaturedBadge: 'Featured',
  cardTypeLabel: 'Yacht type:',
  cardLocationLabel: 'Location:',
  cardCapacityLabel: 'Passenger capacity:',
  cardBuildYearLabel: 'Build year:',
  cardCabinsLabel: 'Cabins:',
  cardLengthLabel: 'Length:',
  cardViewButton: 'View yacht',
  yachtTypeGulet: 'Gulet',
  yachtTypeMotoryacht: 'Motor yacht',
  yachtTypeSailing: 'Sailing yacht',
  yachtTypeCatamaran: 'Catamaran',
  yachtTypeOther: 'Yacht',
  sortButton: 'Sort',
  filtersButton: 'Filters',
  noResultsMessage: 'No yachts match your filters. Clear the filters and try again.',
  filtersCloseAria: 'Close filters',
  filtersTitle: 'Filter boats',
  filtersTypeTitle: 'Boat type',
  filtersPortTitle: 'Departure port',
  filtersTypeOther: 'Other',
  filtersDailyPriceTitle: 'Daily price',
  filtersCapacityTitle: 'Guest capacity',
  filtersCabinsTitle: 'Number of cabins',
  filtersClearButton: 'Reset filters',
  filtersApplyButtonWithCount: (n) => `Show results (${n})`,
  filterAll: 'All',
  filterUpTo: (amount) => `Up to ${amount}`,
  filterPeopleRange: (label) => `${label} people`,
  filterCabinsRange: (label) => `${label} cabins`,
  sortCloseAria: 'Close',
  sortTitle: 'Sort',
  sortDefault: 'Recommended',
  sortPriceAsc: 'Price: low to high',
  sortPriceDesc: 'Price: high to low',
  sortCapacityAsc: 'Capacity: low to high',
  sortCapacityDesc: 'Capacity: high to low',
  sortCabinsAsc: 'Cabins: low to high',
  sortCabinsDesc: 'Cabins: high to low',
  rentalModeTabsAria: 'Rental type',
  rentalModeDaily: 'Daily',
  rentalModeOvernight: 'Overnight',
  featuresAriaLabel: 'Features',
  defaultInquiryTitle: 'CHECK AVAILABILITY',
  defaultInquiryCta: 'ASK AVAILABILITY',
  defaultTrustBullets: [
    'Plan from the daily starting price',
    'Choose your preferred date',
    'Our team will get back to you personally',
  ],
  defaultNoteTitle: 'Please note',
  defaultNoteSubtitle:
    'No payment is taken at this step; your request is forwarded and we will contact you about availability.',
  selectFromCalendarFallback: 'Select from the calendar',
  selectedDayLabel: 'Selected day',
  dailyLabel: 'Daily',
  startingPriceLabel: 'Starting price:',
  overnightTotalLabel: 'Overnight total',
  overnightLabel: 'Overnight',
  perNightSuffix: '/ night',
  modesClosedWarning:
    'Daily and overnight requests are both closed for this yacht. Please enable at least one mode from the content management.',
  inquiryModalTitle: 'Booking',
  modalCloseAria: 'Close',
  stepAria: (step, max) => `Step ${step} / ${max}`,
  step1Label: 'Guests & Date',
  step2Label: 'Your Details',
  guestCountLabel: 'How many guests?',
  decreaseAria: 'Decrease',
  increaseAria: 'Increase',
  continueButton: 'Continue',
  validationFirstNameRequired: 'First name is required',
  validationLastNameRequired: 'Last name is required',
  validationEmailInvalid: 'Enter a valid email address',
  validationPhoneRequired: 'Enter a valid phone number',
  turnstileRequired: 'Please complete the verification checkbox.',
  selectDateRequired: 'Please select a date from the calendar.',
  selectRangeRequired: 'Please select a valid overnight date range.',
  submitFailed: 'Submission failed.',
  connectionError: 'Connection error.',
  submitSuccess: 'Your request has been received. We will contact you shortly.',
  summaryTitle: 'Rental summary',
  summaryDuration: 'Duration',
  summaryNights: (n) => `${n} night${n === 1 ? '' : 's'}`,
  labelFirstName: 'First name',
  labelLastName: 'Last name',
  labelEmail: 'Email address',
  labelPhone: 'Phone',
  labelMessage: 'Message (optional)',
  step3Label: 'Review & Send',
  datesHeading: 'Choose your rental date',
  rangeHeading: 'Choose your rental dates',
  pickStartCta: 'Choose a start date to continue',
  pickEndCta: 'Choose a check-out date to continue',
  priceMissingCta: 'No price is set for these dates',
  toReviewButton: 'Continue to review',
  submitButton: 'Send booking request',
  backButton: 'Back',
  contactHeading: 'Your contact details',
  reviewDetailsHeading: 'Your details',
  editButton: 'Edit',
  emailReplyNote: 'We will get back to you at this address or by phone',
  summaryOneDay: '1 day',
  priceOnRequest: 'We will let you know',
  paymentHeading: 'Payment',
  paymentNote: 'No payment is taken now. We will check availability and get in touch with you.',
  sending: 'Sending...',
}

const DE: YachtUi = {
  locale: 'de',
  numberLocale: 'de-DE',
  dateLocale: 'de-DE',
  locationInfoAria: (loc) => `Standort: ${loc}`,
  headerDeparture: 'Abfahrtsort:',
  headerDeposit: (percent) => `Mit ${percent} % Anzahlung reservieren`,
  headerRentalDaily: 'Tagesmiete',
  headerRentalOvernight: 'Miete mit Übernachtung',
  headerRentalBoth: 'Tagesmiete und Miete mit Übernachtung',
  technicalHeading: 'Technische Daten',
  specBuildYear: 'Baujahr',
  specCapacity: 'Gästekapazität',
  specCabins: 'Kabinen',
  specWc: 'WC',
  specLength: 'Länge',
  specCrew: 'Kapitän und Besatzung',
  specEngine: 'Motor',
  descriptionHeading: 'Details zum Boot',
  descriptionShowMore: 'Mehr über dieses Boot erfahren',
  galleryLoadingAria: 'Galerie wird geladen',
  breadcrumbYachtRental: 'Yachtcharter',
  locationHeadingSuffix: 'YACHTCHARTER',
  locationEmptyStateMessage: 'Für diesen Standort wurden noch keine Yachten hinzugefügt.',
  routeHeading: 'Routenvorschläge',
  amenitiesHeading: 'Ausstattung an Bord',
  preInfoHeading: 'Vor der Miete',
  policyCancelTitle: 'Storno- / Zahlungsbedingungen',
  policyCancelCheckPriceDefault: 'Preis prüfen',
  policyLicenceTitle: 'Erforderliches Dokument / Führerschein',
  policyPetsTitle: 'Haustiere',
  policyPaymentMethodsTitle: 'Vom Charterunternehmen akzeptierte Zahlungsmethoden',
  policyMarinaTitle: 'Über die Marina',
  relatedToursHeading: 'Empfohlene Touren mit diesem Boot',
  relatedYachtsHeading: 'Ähnliche Boote, die Ihnen gefallen könnten',
  relatedYachtsPrev: 'Vorherige Boote',
  relatedYachtsNext: 'Nächste Boote',
  viewAllYachts: 'Alle Boote ansehen',
  termsNotesHeading: 'Bedingungen und Hinweise',
  cardNoImage: 'Kein Bild',
  cardFeaturedBadge: 'Empfohlen',
  cardTypeLabel: 'Yachttyp:',
  cardLocationLabel: 'Standort:',
  cardCapacityLabel: 'Personenkapazität:',
  cardBuildYearLabel: 'Baujahr:',
  cardCabinsLabel: 'Kabinen:',
  cardLengthLabel: 'Länge:',
  cardViewButton: 'Yacht ansehen',
  yachtTypeGulet: 'Gulet',
  yachtTypeMotoryacht: 'Motoryacht',
  yachtTypeSailing: 'Segelyacht',
  yachtTypeCatamaran: 'Katamaran',
  yachtTypeOther: 'Yacht',
  sortButton: 'Sortieren',
  filtersButton: 'Filter',
  noResultsMessage: 'Keine Yacht entspricht Ihren Filtern. Setzen Sie die Filter zurück und versuchen Sie es erneut.',
  filtersCloseAria: 'Filter schließen',
  filtersTitle: 'Boote filtern',
  filtersTypeTitle: 'Bootstyp',
  filtersPortTitle: 'Abfahrtshafen',
  filtersTypeOther: 'Andere',
  filtersDailyPriceTitle: 'Tagespreis',
  filtersCapacityTitle: 'Personenkapazität',
  filtersCabinsTitle: 'Anzahl der Kabinen',
  filtersClearButton: 'Filter zurücksetzen',
  filtersApplyButtonWithCount: (n) => `Ergebnisse anzeigen (${n})`,
  filterAll: 'Alle',
  filterUpTo: (amount) => `Bis zu ${amount}`,
  filterPeopleRange: (label) => `${label} Personen`,
  filterCabinsRange: (label) => `${label} Kabinen`,
  sortCloseAria: 'Schließen',
  sortTitle: 'Sortieren',
  sortDefault: 'Empfohlen',
  sortPriceAsc: 'Preis: aufsteigend',
  sortPriceDesc: 'Preis: absteigend',
  sortCapacityAsc: 'Kapazität: aufsteigend',
  sortCapacityDesc: 'Kapazität: absteigend',
  sortCabinsAsc: 'Kabinen: aufsteigend',
  sortCabinsDesc: 'Kabinen: absteigend',
  rentalModeTabsAria: 'Mietart',
  rentalModeDaily: 'Täglich',
  rentalModeOvernight: 'Übernachtung',
  featuresAriaLabel: 'Merkmale',
  defaultInquiryTitle: 'VERFÜGBARKEIT PRÜFEN',
  defaultInquiryCta: 'VERFÜGBARKEIT ANFRAGEN',
  defaultTrustBullets: [
    'Planen Sie ab dem täglichen Startpreis',
    'Wählen Sie Ihr bevorzugtes Datum',
    'Unser Team meldet sich persönlich bei Ihnen',
  ],
  defaultNoteTitle: 'Hinweis',
  defaultNoteSubtitle:
    'In diesem Schritt wird keine Zahlung eingezogen; Ihre Anfrage wird weitergeleitet und wir kontaktieren Sie bezüglich der Verfügbarkeit.',
  selectFromCalendarFallback: 'Im Kalender auswählen',
  selectedDayLabel: 'Ausgewählter Tag',
  dailyLabel: 'Täglich',
  startingPriceLabel: 'Startpreis:',
  overnightTotalLabel: 'Übernachtung gesamt',
  overnightLabel: 'Übernachtung',
  perNightSuffix: '/ Nacht',
  modesClosedWarning:
    'Für diese Yacht sind weder Tages- noch Übernachtungsanfragen verfügbar. Bitte aktivieren Sie mindestens einen Modus in der Inhaltsverwaltung.',
  inquiryModalTitle: 'Buchung',
  modalCloseAria: 'Schließen',
  stepAria: (step, max) => `Schritt ${step} / ${max}`,
  step1Label: 'Gäste und Datum',
  step2Label: 'Ihre Daten',
  guestCountLabel: 'Wie viele Gäste?',
  decreaseAria: 'Verringern',
  increaseAria: 'Erhöhen',
  continueButton: 'Weiter',
  validationFirstNameRequired: 'Vorname erforderlich',
  validationLastNameRequired: 'Nachname erforderlich',
  validationEmailInvalid: 'Gültige E-Mail-Adresse eingeben',
  validationPhoneRequired: 'Gültige Telefonnummer eingeben',
  turnstileRequired: 'Bitte bestätigen Sie das Kontrollkästchen.',
  selectDateRequired: 'Bitte wählen Sie ein Datum im Kalender.',
  selectRangeRequired: 'Bitte wählen Sie einen gültigen Übernachtungszeitraum.',
  submitFailed: 'Übermittlung fehlgeschlagen.',
  connectionError: 'Verbindungsfehler.',
  submitSuccess: 'Ihre Anfrage ist eingegangen. Wir melden uns in Kürze bei Ihnen.',
  summaryTitle: 'Mietübersicht',
  summaryDuration: 'Dauer',
  summaryNights: (n) => (n === 1 ? `${n} Nacht` : `${n} Nächte`),
  labelFirstName: 'Vorname',
  labelLastName: 'Nachname',
  labelEmail: 'E-Mail-Adresse',
  labelPhone: 'Telefon',
  labelMessage: 'Nachricht (optional)',
  step3Label: 'Prüfen und senden',
  datesHeading: 'Wählen Sie Ihr Mietdatum',
  rangeHeading: 'Wählen Sie Ihren Mietzeitraum',
  pickStartCta: 'Startdatum wählen, um fortzufahren',
  pickEndCta: 'Abreisedatum wählen, um fortzufahren',
  priceMissingCta: 'Für diese Daten ist kein Preis hinterlegt',
  toReviewButton: 'Weiter zur Prüfung',
  submitButton: 'Buchungsanfrage senden',
  backButton: 'Zurück',
  contactHeading: 'Ihre Kontaktdaten',
  reviewDetailsHeading: 'Ihre Daten',
  editButton: 'Ändern',
  emailReplyNote: 'Wir melden uns per E-Mail oder Telefon bei Ihnen',
  summaryOneDay: '1 Tag',
  priceOnRequest: 'Teilen wir Ihnen mit',
  paymentHeading: 'Zahlung',
  paymentNote: 'Jetzt wird keine Zahlung erhoben. Wir prüfen die Verfügbarkeit und melden uns bei Ihnen.',
  sending: 'Wird gesendet...',
}

const RU: YachtUi = {
  locale: 'ru',
  numberLocale: 'ru-RU',
  dateLocale: 'ru-RU',
  locationInfoAria: (loc) => `Местоположение: ${loc}`,
  headerDeparture: 'Место отправления:',
  headerDeposit: (percent) => `Бронирование с предоплатой ${percent}%`,
  headerRentalDaily: 'Аренда на день',
  headerRentalOvernight: 'Аренда с ночёвкой',
  headerRentalBoth: 'Аренда на день и с ночёвкой',
  technicalHeading: 'Технические характеристики',
  specBuildYear: 'Год постройки',
  specCapacity: 'Вместимость гостей',
  specCabins: 'Каюты',
  specWc: 'Туалет',
  specLength: 'Длина',
  specCrew: 'Капитан и экипаж',
  specEngine: 'Двигатель',
  descriptionHeading: 'О судне',
  descriptionShowMore: 'Узнать больше об этом судне',
  galleryLoadingAria: 'Загрузка галереи',
  breadcrumbYachtRental: 'Аренда яхт',
  locationHeadingSuffix: 'АРЕНДА ЯХТ',
  locationEmptyStateMessage: 'Для этого места пока не добавлены яхты.',
  routeHeading: 'Предлагаемые маршруты',
  amenitiesHeading: 'Удобства на борту',
  preInfoHeading: 'Перед арендой',
  policyCancelTitle: 'Политика отмены / оплаты',
  policyCancelCheckPriceDefault: 'Уточните цену',
  policyLicenceTitle: 'Необходимый документ / права',
  policyPetsTitle: 'Домашние животные',
  policyPaymentMethodsTitle: 'Способы оплаты, принимаемые чартерной компанией',
  policyMarinaTitle: 'О марине',
  relatedToursHeading: 'Рекомендуемые туры на этом судне',
  relatedYachtsHeading: 'Похожие суда, которые могут вам понравиться',
  relatedYachtsPrev: 'Предыдущие суда',
  relatedYachtsNext: 'Следующие суда',
  viewAllYachts: 'Смотреть все суда',
  termsNotesHeading: 'Условия и примечания',
  cardNoImage: 'Нет фото',
  cardFeaturedBadge: 'Рекомендуем',
  cardTypeLabel: 'Тип яхты:',
  cardLocationLabel: 'Местоположение:',
  cardCapacityLabel: 'Вместимость пассажиров:',
  cardBuildYearLabel: 'Год постройки:',
  cardCabinsLabel: 'Каюты:',
  cardLengthLabel: 'Длина:',
  cardViewButton: 'Смотреть яхту',
  yachtTypeGulet: 'Гулет',
  yachtTypeMotoryacht: 'Моторная яхта',
  yachtTypeSailing: 'Парусная яхта',
  yachtTypeCatamaran: 'Катамаран',
  yachtTypeOther: 'Яхта',
  sortButton: 'Сортировка',
  filtersButton: 'Фильтры',
  noResultsMessage: 'Нет яхт, соответствующих вашим фильтрам. Сбросьте фильтры и попробуйте снова.',
  filtersCloseAria: 'Закрыть фильтры',
  filtersTitle: 'Фильтр яхт',
  filtersTypeTitle: 'Тип яхты',
  filtersPortTitle: 'Порт отправления',
  filtersTypeOther: 'Другие',
  filtersDailyPriceTitle: 'Цена за день',
  filtersCapacityTitle: 'Вместимость гостей',
  filtersCabinsTitle: 'Количество кают',
  filtersClearButton: 'Сбросить фильтры',
  filtersApplyButtonWithCount: (n) => `Показать результаты (${n})`,
  filterAll: 'Все',
  filterUpTo: (amount) => `До ${amount}`,
  filterPeopleRange: (label) => `${label} чел.`,
  filterCabinsRange: (label) => `${label} кают`,
  sortCloseAria: 'Закрыть',
  sortTitle: 'Сортировка',
  sortDefault: 'Рекомендуемые',
  sortPriceAsc: 'Цена: по возрастанию',
  sortPriceDesc: 'Цена: по убыванию',
  sortCapacityAsc: 'Вместимость: по возрастанию',
  sortCapacityDesc: 'Вместимость: по убыванию',
  sortCabinsAsc: 'Каюты: по возрастанию',
  sortCabinsDesc: 'Каюты: по убыванию',
  rentalModeTabsAria: 'Тип аренды',
  rentalModeDaily: 'Посуточно',
  rentalModeOvernight: 'С ночёвкой',
  featuresAriaLabel: 'Особенности',
  defaultInquiryTitle: 'УЗНАТЬ О НАЛИЧИИ',
  defaultInquiryCta: 'ЗАПРОСИТЬ НАЛИЧИЕ',
  defaultTrustBullets: [
    'Планируйте от стартовой цены за день',
    'Выберите удобную для вас дату',
    'Наша команда свяжется с вами лично',
  ],
  defaultNoteTitle: 'Обратите внимание',
  defaultNoteSubtitle:
    'На этом шаге оплата не взимается; ваш запрос будет передан, и мы свяжемся с вами по поводу наличия.',
  selectFromCalendarFallback: 'Выберите в календаре',
  selectedDayLabel: 'Выбранный день',
  dailyLabel: 'Посуточно',
  startingPriceLabel: 'Цена от:',
  overnightTotalLabel: 'Итого с ночёвкой',
  overnightLabel: 'С ночёвкой',
  perNightSuffix: '/ ночь',
  modesClosedWarning:
    'Для этой яхты закрыты оба варианта запроса — посуточный и с ночёвкой. Включите хотя бы один режим в управлении контентом.',
  inquiryModalTitle: 'Бронирование',
  modalCloseAria: 'Закрыть',
  stepAria: (step, max) => `Шаг ${step} / ${max}`,
  step1Label: 'Гости и дата',
  step2Label: 'Ваши данные',
  guestCountLabel: 'Сколько будет гостей?',
  decreaseAria: 'Уменьшить',
  increaseAria: 'Увеличить',
  continueButton: 'Продолжить',
  validationFirstNameRequired: 'Укажите имя',
  validationLastNameRequired: 'Укажите фамилию',
  validationEmailInvalid: 'Введите корректный адрес электронной почты',
  validationPhoneRequired: 'Введите корректный номер телефона',
  turnstileRequired: 'Пожалуйста, отметьте галочку подтверждения.',
  selectDateRequired: 'Пожалуйста, выберите дату в календаре.',
  selectRangeRequired: 'Пожалуйста, выберите корректный период с ночёвкой.',
  submitFailed: 'Отправка не удалась.',
  connectionError: 'Ошибка соединения.',
  submitSuccess: 'Ваш запрос получен. Мы свяжемся с вами в ближайшее время.',
  summaryTitle: 'Детали аренды',
  summaryDuration: 'Длительность',
  summaryNights: (n) => `${n} ноч.`,
  labelFirstName: 'Имя',
  labelLastName: 'Фамилия',
  labelEmail: 'Адрес эл. почты',
  labelPhone: 'Телефон',
  labelMessage: 'Сообщение (необязательно)',
  step3Label: 'Проверка и отправка',
  datesHeading: 'Выберите дату аренды',
  rangeHeading: 'Выберите даты аренды',
  pickStartCta: 'Выберите дату начала, чтобы продолжить',
  pickEndCta: 'Выберите дату выезда, чтобы продолжить',
  priceMissingCta: 'На эти даты цена не указана',
  toReviewButton: 'Перейти к проверке',
  submitButton: 'Отправить запрос на бронирование',
  backButton: 'Назад',
  contactHeading: 'Ваши контактные данные',
  reviewDetailsHeading: 'Ваши данные',
  editButton: 'Изменить',
  emailReplyNote: 'Мы ответим вам по почте или по телефону',
  summaryOneDay: '1 день',
  priceOnRequest: 'Сообщим вам отдельно',
  paymentHeading: 'Оплата',
  paymentNote: 'Сейчас оплата не взимается. Мы проверим наличие и свяжемся с вами.',
  sending: 'Отправка...',
}

const MAP: Record<SiteLocale, YachtUi> = { tr: TR, en: EN, de: DE, ru: RU }

export function getYachtUi(locale: SiteLocale): YachtUi {
  return MAP[locale] ?? TR
}
