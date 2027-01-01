import type { SiteLocale } from './config'
import { NUMBER_LOCALE } from './localizedLabels'

export type TourPageUi = {
  locale: SiteLocale
  numberLocale: string
  metaTourNotFoundTitle: string
  metaTitleSuffix: string
  metaDescriptionFallback: (tourTitle: string) => string
  breadcrumbHome: string
  breadcrumbTours: string
  galleryImageAlt: (tourTitle: string, index: number) => string
  videoNotSupported: string
  foodMenuFallbackTitle: string
  extrasSectionTitle: string
  pricePerPerson: string
  /** Özel tur: kişi başı yerine grup fiyatı etiketi + ödeme notu. */
  priceGroup: string
  /** Özel turda tekne fiyatları farklıysa (en ucuz tekne gösterilir). */
  priceFromBoats: string
  privateTourPaymentNote: string
  priceTotal: string
  itineraryTitle: string
  highlightsTitle: string
  tourDetailsTitle: string
  quickFactDuration: string
  quickFactAvailability: string
  quickFactDeparture: string
  quickFactLanguage: string
  quickFactGroupType: string
  quickFactCapacity: string
  quickFactCapacityValue: (n: number) => string
  includedTitle: string
  notIncludedTitle: string
  /** Tur sayfasındaki iki sütunun başlıkları. */
  priceIncludedTitle: string
  priceNotIncludedTitle: string
  departureMetaLabel: string
  durationMetaLabel: string
  captainLabel: string
  captainAvatarAltFallback: string
  hostWhyFallbackTitle: string
  faqDefaultTitle: string
  faqMissingQuestion: string
  faqWhatsappCta: string
  faqContactCta: string
  reviewsSectionTitle: string
  /** Öne çıkanların hemen altındaki kısa alıntı şeridi başlığı. */
  reviewExcerptLabel: string
  /** Alıntı şeridindeki "tüm yorumları gör" linki. */
  reviewExcerptReadAll: string
  /** Alıntı kartındaki "devamını oku" butonu (tam yorum metnini açar). */
  reviewExcerptReadMore: string
  /** "i" ikonuna tıklayınca açılan açıklama balonu metni. */
  reviewExcerptInfoText: string
  /** "i" ikonunun erişilebilirlik etiketi. */
  reviewExcerptInfoAria: string
  /** Google yorumlarında ismin altındaki satır. */
  reviewExcerptSourceLabel: string
  /** Sitemiz üzerinden gelen misafir yorumlarının alıntı rozeti. */
  reviewExcerptGuestLabel: string
  /** Açılır popup'ın kapatma butonu etiketi. */
  reviewExcerptInfoClose: string
  /** Çok küçük kaynak satırı (Google). */
  reviewsGoogleAttribution: string
  reviewsMoreDefault: string
  ratingAriaLabel: (value: number, max: number) => string
  reviewsCountSuffix: string
  defaultRatingLabel: string
  whereHeadingFallback: string
  foodMenuDetailBtn: string
  foodMenuCloseAria: string
  foodMenuEmptyDetail: string
  foodMenuExcerptAria: string
  tourDescriptionHeading: string
  tourDescriptionShowMore: string
  tourDescriptionShowLess: string
  photoGridOpenGallery: string
  photoGridSeeAll: string
  /** Galerideki video düğmesi. */
  photoGridWatchVideo: string
  photoGridSeeAllWithExtra: (extraCount: number) => string
  /** Mobil 2. görseldeki “tüm fotoğraflar” (+toplam adet). */
  photoGridMobileSeeAllWithCount: (totalCount: number) => string
  photoGridLightboxAria: string
  photoGridClose: string
  photoGridPrev: string
  photoGridNext: string
  tourCardViewTour: string
  /** "Tekneniz" bölümü (tur sayfası) — satır kartı ve detay penceresi. */
  boatEyebrow: string
  boatViewDetails: string
  boatGuestsSuffix: (n: string) => string
  boatBuildYearShort: (year: string) => string
  boatSeeAllPhotos: (n: string) => string
  boatGalleryAria: string
  boatAmenitiesHeading: string
  boatSpecsHeading: string
  boatSpecBuildYear: string
  boatSpecCapacity: string
  boatSpecCabins: string
  boatSpecWc: string
  boatSpecLength: string
  boatSpecCrew: string
  boatCloseAria: string
  tourCardPopularBadge: string
  tourCardPerPersonFrom: (priceFormatted: string) => string
  /** Kart fiyat satırı: tutardan önce (küçük gri). */
  tourCardPriceMutedBefore: string
  /** Kart fiyat satırı: tutardan sonra (küçük gri). */
  tourCardPriceMutedAfter: string
  tourCardReviews: (n: number) => string
  tourCardRatingPoints: (rating: number) => string
  tourCardCoverAltFallback: string
  tourCardNoImage: string
  tourCardDeparturePrefix: string
  tourCardDurationPrefix: string
  tourCardGoogleReviewsTitle: string
  /** Görünmez; yalnızca ekran okuyucu için bölüm adı. */
  reelsAriaLabel: string
  /** Klip sırası; görünmez, video `aria-label`. */
  reelsVideoAria: (indexOneBased: number, total: number) => string
  reelsMuteAria: string
  reelsUnmuteAria: string
  /** Bilet sınıfı showcase başlığı (tur sayfası). */
  classesShowcaseTitle: string
  classesShowcaseSubtitle: string
  classesShowcaseSelectAria: string
  classesShowcaseImagePrev: string
  classesShowcaseImageNext: string
  classesShowcaseImageCounter: (current: number, total: number) => string
  classesShowcaseNoImage: string
  classesShowcaseHighlightsTitle: string
  /** Mobil/desktop rezervasyon kartı */
  stickyBookTitle: string
  stickyBookCtaMobile: string
  stickyBookCtaDesktop: string
  stickyBookContinueForPrice: string
  stickyPriceLabel: string
  stickyDepositPercentage: (percent: number) => string
  stickyDepositFixed: string
  stickyTrustBadges: [string, string, string]
  stickyDemandTitle: string
  stickyDemandSubtitle: string
  stickyDemandAria: string
  headerMobileTicket: string
  headerInstantConfirmation: string
  headerGroupTour: string
  headerPrivateTour: string
  /** /rezervasyon/[slug] sayfası: tur detayına dönüş linki. */
  reservationBackToTour: string
  /** /rezervasyon/[slug] sayfası: başlığın üstündeki küçük etiket. */
  reservationEyebrow: string
}

const UI: Record<SiteLocale, TourPageUi> = {
  tr: {
    locale: 'tr',
    numberLocale: NUMBER_LOCALE.tr,
    metaTourNotFoundTitle: 'Tur bulunamadı',
    metaTitleSuffix: ' | Çeşme Tekne Turu',
    metaDescriptionFallback: (tourTitle) => `Çeşme tekne turu: ${tourTitle}. Rezervasyon yapın.`,
    breadcrumbHome: 'Ana Sayfa',
    breadcrumbTours: 'Turlar',
    galleryImageAlt: (tourTitle, i) => `${tourTitle} - Görsel ${i + 1}`,
    videoNotSupported: 'Tarayıcınız video etiketini desteklemiyor.',
    foodMenuFallbackTitle: 'Yemek menüsü',
    extrasSectionTitle: 'Ekstra Hizmetler',
    pricePerPerson: 'Kişi başı',
    priceGroup: 'Grup fiyatı',
    priceFromBoats: 'Başlangıç fiyatı',
    privateTourPaymentNote: 'Ödeme yok — talep gönderin',
    priceTotal: 'Toplam',
    itineraryTitle: 'Tur programı',
    highlightsTitle: 'ÖNE ÇIKANLAR',
    tourDetailsTitle: 'TUR DETAYLARI',
    quickFactDuration: 'Süre',
    quickFactAvailability: 'Uygunluk',
    quickFactDeparture: 'Kalkış',
    quickFactLanguage: 'Dil',
    quickFactGroupType: 'Grup Tipi',
    quickFactCapacity: 'Kapasite',
    quickFactCapacityValue: (n) => `${n} kişi`,
    includedTitle: 'Dahil olanlar',
    notIncludedTitle: 'Dahil olmayanlar',
    priceIncludedTitle: 'Fiyata dahil olanlar',
    priceNotIncludedTitle: 'Fiyata dahil olmayanlar',
    departureMetaLabel: 'Kalkış:',
    durationMetaLabel: 'Süre:',
    captainLabel: 'Kaptan',
    captainAvatarAltFallback: 'Kaptan',
    hostWhyFallbackTitle: "WHY I THINK YOU'LL LOVE THIS TOUR",
    faqDefaultTitle: 'Sıkça sorulan sorular',
    faqMissingQuestion: 'Sorunuz yukarıda yer almıyor mu?',
    faqWhatsappCta: "WhatsApp'tan Yazın",
    faqContactCta: 'Bize Ulaşın',
    reviewsSectionTitle: 'Yorumlar',
    reviewExcerptLabel: 'Misafirlerimiz ne diyor?',
    reviewExcerptReadAll: 'Tüm yorumları gör',
    reviewExcerptReadMore: 'Devamını oku',
    reviewExcerptInfoText:
      'Gezginlerin bu etkinlikte en çok neleri sevdiğini anlayabilmeniz için en faydalı yorumlardan bazılarını sizin için derledik.',
    reviewExcerptInfoAria: 'Bu yorumlar nasıl seçildi?',
    reviewExcerptSourceLabel: 'Google yorumu',
    reviewExcerptGuestLabel: 'Doğrulanmış misafir yorumu',
    reviewExcerptInfoClose: 'Kapat',
    reviewsGoogleAttribution: "Yorumlar Google'dan alınmıştır.",
    reviewsMoreDefault: 'Daha fazla yorumu okuyun',
    ratingAriaLabel: (v, max) => `Puan: ${v} / ${max}`,
    reviewsCountSuffix: 'yorum',
    defaultRatingLabel: 'EXCELLENT',
    whereHeadingFallback: 'Nerede',
    foodMenuDetailBtn: 'Detay',
    foodMenuCloseAria: 'Kapat',
    foodMenuEmptyDetail: 'Bu menü öğesi için detay metni eklenmemiş.',
    foodMenuExcerptAria: 'Menü satırları',
    tourDescriptionHeading: 'Tur detayları',
    tourDescriptionShowMore: 'Bu tur hakkında daha fazla bilgi edinin',
    tourDescriptionShowLess: 'Daha az göster',
    photoGridOpenGallery: 'Galeriyi aç',
    photoGridSeeAll: 'TÜM FOTOĞRAFLARI GÖR',
    photoGridWatchVideo: 'VİDEOYU İZLE',
    photoGridSeeAllWithExtra: (extra) => `TÜM FOTOĞRAFLARI GÖR (+${extra})`,
    photoGridMobileSeeAllWithCount: (total) => `TÜM FOTOĞRAFLARI GÖR (+${total})`,
    photoGridLightboxAria: 'Fotoğraf galerisi',
    photoGridClose: 'Kapat',
    photoGridPrev: 'Önceki',
    photoGridNext: 'Sonraki',
    tourCardViewTour: 'Turu görüntüle',
    boatEyebrow: 'TEKNENİZ',
    boatViewDetails: 'Detayları gör',
    boatGuestsSuffix: (n) => `${n} Misafir`,
    boatBuildYearShort: (year) => `Yapım Yılı ${year}`,
    boatSeeAllPhotos: (n) => `Tüm fotoğrafları gör (+${n})`,
    boatGalleryAria: 'Tekne fotoğrafları',
    boatAmenitiesHeading: 'Teknedeki olanaklar',
    boatSpecsHeading: 'Teknik özellikler',
    boatSpecBuildYear: 'Yapım Yılı',
    boatSpecCapacity: 'Yolcu Kapasitesi',
    boatSpecCabins: 'Kabin',
    boatSpecWc: 'WC',
    boatSpecLength: 'Uzunluk',
    boatSpecCrew: 'Mürettebat',
    boatCloseAria: 'Kapat',
    tourCardPopularBadge: 'En Popüler',
    tourCardPerPersonFrom: (p) => `Kişi başı ${p}’den başlayan fiyatlarla`,
    tourCardPriceMutedBefore: 'Kişi başı ',
    tourCardPriceMutedAfter: '’den başlayan fiyatlarla',
    tourCardReviews: (n) => `${n} değerlendirme`,
    tourCardRatingPoints: (r) => `${r} puan`,
    tourCardCoverAltFallback: 'Tur görseli',
    tourCardNoImage: 'Görsel yok',
    tourCardDeparturePrefix: 'Kalkış Noktası: ',
    tourCardDurationPrefix: 'Tur Süresi: ',
    tourCardGoogleReviewsTitle: 'Google yorumları',
    reelsAriaLabel: 'Tur videoları',
    reelsVideoAria: (n, t) => `Video ${n} / ${t}`,
    reelsMuteAria: 'Sesi aç',
    reelsUnmuteAria: 'Sessize al',
    classesShowcaseTitle: 'BİLET SINIFLARI',
    classesShowcaseSubtitle: 'Size en uygun deneyimi seçin',
    classesShowcaseSelectAria: 'Bilet sınıfı seçin',
    classesShowcaseImagePrev: 'Önceki görsel',
    classesShowcaseImageNext: 'Sonraki görsel',
    classesShowcaseImageCounter: (c, t) => `${c} / ${t}`,
    classesShowcaseNoImage: 'Görsel yok',
    classesShowcaseHighlightsTitle: 'Sunulanlar',
    stickyBookTitle: 'Rezervasyon',
    stickyBookCtaMobile: 'Rezervasyon yap',
    stickyBookCtaDesktop: 'REZERVASYON YAP',
    stickyBookContinueForPrice: 'Fiyat için devam edin',
    stickyPriceLabel: 'Fiyat:',
    stickyDepositPercentage: (p) => `%${p} kapora ile ödeyin`,
    stickyDepositFixed: 'Kapora ile ödeyin',
    stickyTrustBadges: ['En İyi Fiyat Garantisi', 'Küçük Grup Deneyimi', 'Esnek İptal'],
    stickyDemandTitle: 'Bu tur için talepler yoğun',
    stickyDemandSubtitle: 'Erken rezervasyon önerilir',
    stickyDemandAria: 'Talep uyarısı',
    headerMobileTicket: 'Mobil bilet',
    headerInstantConfirmation: 'Anında onay',
    headerGroupTour: 'Grup turu',
    headerPrivateTour: 'Özel tur',
    reservationBackToTour: 'Tur detayına dön',
    reservationEyebrow: 'Rezervasyon',
  },
  en: {
    locale: 'en',
    numberLocale: NUMBER_LOCALE.en,
    metaTourNotFoundTitle: 'Tour not found',
    metaTitleSuffix: ' | Çeşme Boat Tours',
    metaDescriptionFallback: (tourTitle) => `Çeşme boat tour: ${tourTitle}. Book online.`,
    breadcrumbHome: 'Home',
    breadcrumbTours: 'Tours',
    galleryImageAlt: (tourTitle, i) => `${tourTitle} - Photo ${i + 1}`,
    videoNotSupported: 'Your browser does not support the video tag.',
    foodMenuFallbackTitle: 'Food menu',
    extrasSectionTitle: 'Optional extras',
    pricePerPerson: 'Per person',
    priceGroup: 'Group price',
    priceFromBoats: 'Starting price',
    privateTourPaymentNote: 'No payment — send a request',
    priceTotal: 'Total',
    itineraryTitle: 'Itinerary',
    highlightsTitle: 'HIGHLIGHTS',
    tourDetailsTitle: 'TOUR DETAILS',
    quickFactDuration: 'Duration',
    quickFactAvailability: 'Availability',
    quickFactDeparture: 'Departure',
    quickFactLanguage: 'Language',
    quickFactGroupType: 'Group type',
    quickFactCapacity: 'Capacity',
    quickFactCapacityValue: (n) => (n === 1 ? '1 guest' : `${n} guests`),
    includedTitle: "What's included",
    notIncludedTitle: 'Not included',
    priceIncludedTitle: 'Included in the price',
    priceNotIncludedTitle: 'Not included in the price',
    departureMetaLabel: 'Departure:',
    durationMetaLabel: 'Duration:',
    captainLabel: 'Captain',
    captainAvatarAltFallback: 'Captain',
    hostWhyFallbackTitle: "WHY I THINK YOU'LL LOVE THIS TOUR",
    faqDefaultTitle: 'Frequently asked questions',
    faqMissingQuestion: "Don't see your question?",
    faqWhatsappCta: 'Message us on WhatsApp',
    faqContactCta: 'Contact Us',
    reviewsSectionTitle: 'Reviews',
    reviewExcerptLabel: 'What our guests say',
    reviewExcerptReadAll: 'See all reviews',
    reviewExcerptReadMore: 'Read more',
    reviewExcerptInfoText:
      "We've compiled some of the most helpful reviews so you can see what travelers loved most about this experience.",
    reviewExcerptInfoAria: 'How were these reviews picked?',
    reviewExcerptSourceLabel: 'Google review',
    reviewExcerptGuestLabel: 'Verified guest review',
    reviewExcerptInfoClose: 'Close',
    reviewsGoogleAttribution: 'Reviews are from Google.',
    reviewsMoreDefault: 'Read more reviews',
    ratingAriaLabel: (v, max) => `Rating: ${v} out of ${max}`,
    reviewsCountSuffix: 'reviews',
    defaultRatingLabel: 'EXCELLENT',
    whereHeadingFallback: 'Location',
    foodMenuDetailBtn: 'Details',
    foodMenuCloseAria: 'Close',
    foodMenuEmptyDetail: 'No details have been added for this menu item.',
    foodMenuExcerptAria: 'Menu lines',
    tourDescriptionHeading: 'Tour details',
    tourDescriptionShowMore: 'Learn more about this tour',
    tourDescriptionShowLess: 'Show less',
    photoGridOpenGallery: 'Open gallery',
    photoGridSeeAll: 'SEE ALL PHOTOS',
    photoGridWatchVideo: 'WATCH VIDEO',
    photoGridSeeAllWithExtra: (extra) => `SEE ALL PHOTOS (+${extra})`,
    photoGridMobileSeeAllWithCount: (total) => `SEE ALL PHOTOS (+${total})`,
    photoGridLightboxAria: 'Photo gallery',
    photoGridClose: 'Close',
    photoGridPrev: 'Previous',
    photoGridNext: 'Next',
    tourCardViewTour: 'View tour',
    boatEyebrow: 'YOUR BOAT',
    boatViewDetails: 'View details',
    boatGuestsSuffix: (n) => `${n} Guests`,
    boatBuildYearShort: (year) => `Built ${year}`,
    boatSeeAllPhotos: (n) => `See all photos (+${n})`,
    boatGalleryAria: 'Boat photos',
    boatAmenitiesHeading: 'Onboard amenities',
    boatSpecsHeading: 'Specifications',
    boatSpecBuildYear: 'Year built',
    boatSpecCapacity: 'Guest capacity',
    boatSpecCabins: 'Cabins',
    boatSpecWc: 'WC',
    boatSpecLength: 'Length',
    boatSpecCrew: 'Crew',
    boatCloseAria: 'Close',
    tourCardPopularBadge: 'Most popular',
    tourCardPerPersonFrom: (p) => `From ${p} per person — starting prices`,
    tourCardPriceMutedBefore: 'From ',
    tourCardPriceMutedAfter: ' per person — starting prices',
    tourCardReviews: (n) => (n === 1 ? '1 review' : `${n} reviews`),
    tourCardRatingPoints: (r) => `${r} rating`,
    tourCardCoverAltFallback: 'Tour image',
    tourCardNoImage: 'No image',
    tourCardDeparturePrefix: 'Departure: ',
    tourCardDurationPrefix: 'Duration: ',
    tourCardGoogleReviewsTitle: 'Google reviews',
    reelsAriaLabel: 'Tour videos',
    reelsVideoAria: (n, t) => `Video ${n} of ${t}`,
    reelsMuteAria: 'Unmute sound',
    reelsUnmuteAria: 'Mute sound',
    classesShowcaseTitle: 'TICKET CLASSES',
    classesShowcaseSubtitle: 'Choose the experience that suits you',
    classesShowcaseSelectAria: 'Select a ticket class',
    classesShowcaseImagePrev: 'Previous photo',
    classesShowcaseImageNext: 'Next photo',
    classesShowcaseImageCounter: (c, t) => `${c} / ${t}`,
    classesShowcaseNoImage: 'No image',
    classesShowcaseHighlightsTitle: 'What you get',
    stickyBookTitle: 'Booking',
    stickyBookCtaMobile: 'BOOK NOW',
    stickyBookCtaDesktop: 'BOOK NOW',
    stickyBookContinueForPrice: 'Continue to see price',
    stickyPriceLabel: 'Price:',
    stickyDepositPercentage: (p) => `Pay with ${p}% deposit`,
    stickyDepositFixed: 'Pay with deposit',
    stickyTrustBadges: ['Best price guarantee', 'Small group experience', 'Flexible cancellation'],
    stickyDemandTitle: 'High demand for this tour',
    stickyDemandSubtitle: 'We recommend booking early',
    stickyDemandAria: 'Demand notice',
    headerMobileTicket: 'Mobile ticket',
    headerInstantConfirmation: 'Instant confirmation',
    headerGroupTour: 'Group tour',
    headerPrivateTour: 'Private tour',
    reservationBackToTour: 'Back to tour details',
    reservationEyebrow: 'Reservation',
  },
  de: {
    locale: 'de',
    numberLocale: NUMBER_LOCALE.de,
    metaTourNotFoundTitle: 'Tour nicht gefunden',
    metaTitleSuffix: ' | Çeşme Bootstouren',
    metaDescriptionFallback: (tourTitle) => `Bootstour in Çeşme: ${tourTitle}. Jetzt buchen.`,
    breadcrumbHome: 'Startseite',
    breadcrumbTours: 'Touren',
    galleryImageAlt: (tourTitle, i) => `${tourTitle} - Bild ${i + 1}`,
    videoNotSupported: 'Ihr Browser unterstützt das Video-Tag nicht.',
    foodMenuFallbackTitle: 'Speisekarte',
    extrasSectionTitle: 'Zusatzleistungen',
    pricePerPerson: 'Pro Person',
    priceGroup: 'Gruppenpreis',
    priceFromBoats: 'Preis ab',
    privateTourPaymentNote: 'Keine Zahlung — Anfrage senden',
    priceTotal: 'Gesamt',
    itineraryTitle: 'Tourprogramm',
    highlightsTitle: 'HIGHLIGHTS',
    tourDetailsTitle: 'TOURDETAILS',
    quickFactDuration: 'Dauer',
    quickFactAvailability: 'Verfügbarkeit',
    quickFactDeparture: 'Abfahrt',
    quickFactLanguage: 'Sprache',
    quickFactGroupType: 'Gruppentyp',
    quickFactCapacity: 'Kapazität',
    quickFactCapacityValue: (n) => (n === 1 ? '1 Person' : `${n} Personen`),
    includedTitle: 'Inklusive',
    notIncludedTitle: 'Nicht inbegriffen',
    priceIncludedTitle: 'Im Preis enthalten',
    priceNotIncludedTitle: 'Nicht im Preis enthalten',
    departureMetaLabel: 'Abfahrt:',
    durationMetaLabel: 'Dauer:',
    captainLabel: 'Kapitän',
    captainAvatarAltFallback: 'Kapitän',
    hostWhyFallbackTitle: 'WARUM SIE DIESE TOUR LIEBEN WERDEN',
    faqDefaultTitle: 'Häufige Fragen',
    faqMissingQuestion: 'Ihre Frage ist nicht dabei?',
    faqWhatsappCta: 'Auf WhatsApp schreiben',
    faqContactCta: 'Kontaktieren Sie uns',
    reviewsSectionTitle: 'Bewertungen',
    reviewExcerptLabel: 'Das sagen unsere Gäste',
    reviewExcerptReadAll: 'Alle Bewertungen ansehen',
    reviewExcerptReadMore: 'Weiterlesen',
    reviewExcerptInfoText:
      'Wir haben einige der hilfreichsten Bewertungen für Sie zusammengestellt, damit Sie sehen, was Reisende an diesem Erlebnis am meisten geschätzt haben.',
    reviewExcerptInfoAria: 'Wie wurden diese Bewertungen ausgewählt?',
    reviewExcerptSourceLabel: 'Google-Bewertung',
    reviewExcerptGuestLabel: 'Verifizierte Gästebewertung',
    reviewExcerptInfoClose: 'Schließen',
    reviewsGoogleAttribution: 'Bewertungen stammen von Google.',
    reviewsMoreDefault: 'Weitere Bewertungen lesen',
    ratingAriaLabel: (v, max) => `Bewertung: ${v} von ${max}`,
    reviewsCountSuffix: 'Bewertungen',
    defaultRatingLabel: 'EXZELLENT',
    whereHeadingFallback: 'Ort',
    foodMenuDetailBtn: 'Details',
    foodMenuCloseAria: 'Schließen',
    foodMenuEmptyDetail: 'Für diesen Menüpunkt wurden keine Details hinterlegt.',
    foodMenuExcerptAria: 'Menüzeilen',
    tourDescriptionHeading: 'Tourdetails',
    tourDescriptionShowMore: 'Mehr über diese Tour erfahren',
    tourDescriptionShowLess: 'Weniger anzeigen',
    photoGridOpenGallery: 'Galerie öffnen',
    photoGridSeeAll: 'ALLE FOTOS ANSEHEN',
    photoGridWatchVideo: 'VIDEO ANSEHEN',
    photoGridSeeAllWithExtra: (extra) => `ALLE FOTOS ANSEHEN (+${extra})`,
    photoGridMobileSeeAllWithCount: (total) => `ALLE FOTOS (+${total})`,
    photoGridLightboxAria: 'Fotogalerie',
    photoGridClose: 'Schließen',
    photoGridPrev: 'Zurück',
    photoGridNext: 'Weiter',
    tourCardViewTour: 'Tour ansehen',
    boatEyebrow: 'IHR BOOT',
    boatViewDetails: 'Details ansehen',
    boatGuestsSuffix: (n) => `${n} Gäste`,
    boatBuildYearShort: (year) => `Baujahr ${year}`,
    boatSeeAllPhotos: (n) => `Alle Fotos ansehen (+${n})`,
    boatGalleryAria: 'Bootsfotos',
    boatAmenitiesHeading: 'Ausstattung an Bord',
    boatSpecsHeading: 'Technische Daten',
    boatSpecBuildYear: 'Baujahr',
    boatSpecCapacity: 'Gästekapazität',
    boatSpecCabins: 'Kabinen',
    boatSpecWc: 'WC',
    boatSpecLength: 'Länge',
    boatSpecCrew: 'Besatzung',
    boatCloseAria: 'Schließen',
    tourCardPopularBadge: 'Am beliebtesten',
    tourCardPerPersonFrom: (p) => `Ab ${p} pro Person — Startpreise`,
    tourCardPriceMutedBefore: 'Ab ',
    tourCardPriceMutedAfter: ' pro Person — Startpreise',
    tourCardReviews: (n) => (n === 1 ? '1 Bewertung' : `${n} Bewertungen`),
    tourCardRatingPoints: (r) => `${r} Punkte`,
    tourCardCoverAltFallback: 'Tourbild',
    tourCardNoImage: 'Kein Bild',
    tourCardDeparturePrefix: 'Abfahrt: ',
    tourCardDurationPrefix: 'Dauer: ',
    tourCardGoogleReviewsTitle: 'Google-Bewertungen',
    reelsAriaLabel: 'Tourvideos',
    reelsVideoAria: (n, t) => `Video ${n} von ${t}`,
    reelsMuteAria: 'Ton einschalten',
    reelsUnmuteAria: 'Stummschalten',
    classesShowcaseTitle: 'TICKETKLASSEN',
    classesShowcaseSubtitle: 'Wählen Sie das passende Erlebnis',
    classesShowcaseSelectAria: 'Ticketklasse wählen',
    classesShowcaseImagePrev: 'Vorheriges Foto',
    classesShowcaseImageNext: 'Nächstes Foto',
    classesShowcaseImageCounter: (c, t) => `${c} / ${t}`,
    classesShowcaseNoImage: 'Kein Bild',
    classesShowcaseHighlightsTitle: 'Inklusive',
    stickyBookTitle: 'Buchung',
    stickyBookCtaMobile: 'JETZT BUCHEN',
    stickyBookCtaDesktop: 'JETZT BUCHEN',
    stickyBookContinueForPrice: 'Weiter für den Preis',
    stickyPriceLabel: 'Preis:',
    stickyDepositPercentage: (p) => `Mit ${p}% Anzahlung bezahlen`,
    stickyDepositFixed: 'Mit Anzahlung bezahlen',
    stickyTrustBadges: ['Bestpreis-Garantie', 'Kleine Gruppe', 'Flexible Stornierung'],
    stickyDemandTitle: 'Hohe Nachfrage für diese Tour',
    stickyDemandSubtitle: 'Frühzeitige Buchung empfohlen',
    stickyDemandAria: 'Nachfragehinweis',
    headerMobileTicket: 'Mobiles Ticket',
    headerInstantConfirmation: 'Sofortige Bestätigung',
    headerGroupTour: 'Gruppentour',
    headerPrivateTour: 'Private Tour',
    reservationBackToTour: 'Zurück zur Tour',
    reservationEyebrow: 'Reservierung',
  },
  ru: {
    locale: 'ru',
    numberLocale: NUMBER_LOCALE.ru,
    metaTourNotFoundTitle: 'Тур не найден',
    metaTitleSuffix: ' | Морские прогулки в Чешме',
    metaDescriptionFallback: (tourTitle) => `Морская прогулка в Чешме: ${tourTitle}. Забронируйте онлайн.`,
    breadcrumbHome: 'Главная',
    breadcrumbTours: 'Туры',
    galleryImageAlt: (tourTitle, i) => `${tourTitle} - Фото ${i + 1}`,
    videoNotSupported: 'Ваш браузер не поддерживает тег видео.',
    foodMenuFallbackTitle: 'Меню',
    extrasSectionTitle: 'Дополнительные услуги',
    pricePerPerson: 'За человека',
    priceGroup: 'Цена за группу',
    priceFromBoats: 'Цена от',
    privateTourPaymentNote: 'Без оплаты — отправьте запрос',
    priceTotal: 'Итого',
    itineraryTitle: 'Программа тура',
    highlightsTitle: 'ОСОБЕННОСТИ',
    tourDetailsTitle: 'ДЕТАЛИ ТУРА',
    quickFactDuration: 'Длительность',
    quickFactAvailability: 'Доступность',
    quickFactDeparture: 'Отправление',
    quickFactLanguage: 'Язык',
    quickFactGroupType: 'Тип группы',
    quickFactCapacity: 'Вместимость',
    quickFactCapacityValue: (n) => `${n} чел.`,
    includedTitle: 'Включено',
    notIncludedTitle: 'Не включено',
    priceIncludedTitle: 'Включено в стоимость',
    priceNotIncludedTitle: 'Не включено в стоимость',
    departureMetaLabel: 'Отправление:',
    durationMetaLabel: 'Длительность:',
    captainLabel: 'Капитан',
    captainAvatarAltFallback: 'Капитан',
    hostWhyFallbackTitle: 'ПОЧЕМУ ВАМ ПОНРАВИТСЯ ЭТОТ ТУР',
    faqDefaultTitle: 'Часто задаваемые вопросы',
    faqMissingQuestion: 'Не нашли свой вопрос?',
    faqWhatsappCta: 'Написать в WhatsApp',
    faqContactCta: 'Связаться с нами',
    reviewsSectionTitle: 'Отзывы',
    reviewExcerptLabel: 'Что говорят наши гости',
    reviewExcerptReadAll: 'Посмотреть все отзывы',
    reviewExcerptReadMore: 'Читать далее',
    reviewExcerptInfoText:
      'Мы собрали для вас несколько самых полезных отзывов, чтобы вы могли увидеть, что путешественникам понравилось больше всего в этом туре.',
    reviewExcerptInfoAria: 'Как были отобраны эти отзывы?',
    reviewExcerptSourceLabel: 'Отзыв Google',
    reviewExcerptGuestLabel: 'Проверенный отзыв гостя',
    reviewExcerptInfoClose: 'Закрыть',
    reviewsGoogleAttribution: 'Отзывы взяты из Google.',
    reviewsMoreDefault: 'Читать больше отзывов',
    ratingAriaLabel: (v, max) => `Рейтинг: ${v} из ${max}`,
    reviewsCountSuffix: 'отзывов',
    defaultRatingLabel: 'ОТЛИЧНО',
    whereHeadingFallback: 'Местоположение',
    foodMenuDetailBtn: 'Подробнее',
    foodMenuCloseAria: 'Закрыть',
    foodMenuEmptyDetail: 'Для этого пункта меню подробности не добавлены.',
    foodMenuExcerptAria: 'Пункты меню',
    tourDescriptionHeading: 'Подробности тура',
    tourDescriptionShowMore: 'Узнать больше об этом туре',
    tourDescriptionShowLess: 'Показать меньше',
    photoGridOpenGallery: 'Открыть галерею',
    photoGridSeeAll: 'ВСЕ ФОТО',
    photoGridWatchVideo: 'СМОТРЕТЬ ВИДЕО',
    photoGridSeeAllWithExtra: (extra) => `ВСЕ ФОТО (+${extra})`,
    photoGridMobileSeeAllWithCount: (total) => `ВСЕ ФОТО (+${total})`,
    photoGridLightboxAria: 'Фотогалерея',
    photoGridClose: 'Закрыть',
    photoGridPrev: 'Назад',
    photoGridNext: 'Далее',
    tourCardViewTour: 'Смотреть тур',
    boatEyebrow: 'ВАШЕ СУДНО',
    boatViewDetails: 'Подробнее',
    boatGuestsSuffix: (n) => `${n} гостей`,
    boatBuildYearShort: (year) => `Год постройки ${year}`,
    boatSeeAllPhotos: (n) => `Смотреть все фото (+${n})`,
    boatGalleryAria: 'Фотографии судна',
    boatAmenitiesHeading: 'Оснащение на борту',
    boatSpecsHeading: 'Технические характеристики',
    boatSpecBuildYear: 'Год постройки',
    boatSpecCapacity: 'Вместимость',
    boatSpecCabins: 'Каюты',
    boatSpecWc: 'Санузлы',
    boatSpecLength: 'Длина',
    boatSpecCrew: 'Экипаж',
    boatCloseAria: 'Закрыть',
    tourCardPopularBadge: 'Популярно',
    tourCardPerPersonFrom: (p) => `От ${p} за человека — стартовые цены`,
    tourCardPriceMutedBefore: 'От ',
    tourCardPriceMutedAfter: ' за человека — стартовые цены',
    tourCardReviews: (n) => `${n} отзывов`,
    tourCardRatingPoints: (r) => `${r} баллов`,
    tourCardCoverAltFallback: 'Фото тура',
    tourCardNoImage: 'Нет фото',
    tourCardDeparturePrefix: 'Отправление: ',
    tourCardDurationPrefix: 'Длительность: ',
    tourCardGoogleReviewsTitle: 'Отзывы Google',
    reelsAriaLabel: 'Видео тура',
    reelsVideoAria: (n, t) => `Видео ${n} из ${t}`,
    reelsMuteAria: 'Включить звук',
    reelsUnmuteAria: 'Выключить звук',
    classesShowcaseTitle: 'КЛАССЫ БИЛЕТОВ',
    classesShowcaseSubtitle: 'Выберите подходящий вам вариант',
    classesShowcaseSelectAria: 'Выбрать класс билета',
    classesShowcaseImagePrev: 'Предыдущее фото',
    classesShowcaseImageNext: 'Следующее фото',
    classesShowcaseImageCounter: (c, t) => `${c} / ${t}`,
    classesShowcaseNoImage: 'Нет фото',
    classesShowcaseHighlightsTitle: 'Что входит',
    stickyBookTitle: 'Бронирование',
    stickyBookCtaMobile: 'ЗАБРОНИРОВАТЬ',
    stickyBookCtaDesktop: 'ЗАБРОНИРОВАТЬ',
    stickyBookContinueForPrice: 'Продолжить, чтобы узнать цену',
    stickyPriceLabel: 'Цена:',
    stickyDepositPercentage: (p) => `Оплатите депозит ${p}%`,
    stickyDepositFixed: 'Оплатите депозитом',
    stickyTrustBadges: ['Гарантия лучшей цены', 'Маленькая группа', 'Гибкая отмена'],
    stickyDemandTitle: 'Высокий спрос на этот тур',
    stickyDemandSubtitle: 'Рекомендуем забронировать заранее',
    stickyDemandAria: 'Уведомление о спросе',
    headerMobileTicket: 'Мобильный билет',
    headerInstantConfirmation: 'Мгновенное подтверждение',
    headerGroupTour: 'Групповой тур',
    headerPrivateTour: 'Индивидуальный тур',
    reservationBackToTour: 'Назад к туру',
    reservationEyebrow: 'Бронирование',
  },
}

export function getTourPageUi(locale: SiteLocale): TourPageUi {
  return UI[locale] ?? UI.tr
}
