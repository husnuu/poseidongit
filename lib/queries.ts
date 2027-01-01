import { PRIVATE_BOATS_GROQ, TOUR_CARD_PRICE_GROQ } from '@/lib/sanity/privateBoatsGroq'
/** Tüm yayımlanmış tur slug'ları (generateStaticParams / sitemap için) */
export const tourSlugsQuery = `*[_type == "tour" && defined(slug.current)]{ "slug": slug.current }`

/** TR + EN + DE slug satırları (locale’li static params / sitemap) */
export const tourSlugRowsForLocalesQuery = `*[_type == "tour" && defined(slug.current)]{
  "tSlug": slug.current,
  "enSlug": translations.en.slug.current,
  "deSlug": translations.de.slug.current,
  "ruSlug": translations.ru.slug.current,
  "image": mainImage.asset->url,
  "noIndex": seo.noIndex == true,
  _updatedAt
}`

export const tourBySlugQuery = `*[_type == "tour" && slug.current == $slug][0] {
  _id,
  title,
  "slug": slug.current,
  shortDescription,
  seo{
    metaTitle,
    metaDescription,
    keywords,
    noIndex,
    ogImage{
      asset,
      alt,
      "url": asset->url,
      "metadata": asset->metadata {
        lqip,
        dimensions
      }
    }
  },
  description,
  mainImage{
    asset,
    "url": asset->url,
    "metadata": asset->metadata {
      lqip,
      dimensions
    }
  },
  gallery[]{
    asset,
    "url": asset->url,
    "metadata": asset->metadata {
      lqip,
      dimensions
    }
  },
  tourVideo{
    enabled,
    showFirst,
    type,
    youtubeUrl,
    vimeoUrl,
    caption,
    "fileUrl": file.asset->url,
    poster{
      asset,
      "url": asset->url,
      "metadata": asset->metadata {
        lqip,
        dimensions
      }
    }
  },
  reelsSection{
    enabled,
    sectionTitle,
    items[]{
      caption,
      "videoUrl": video.asset->url,
      poster{
        asset,
        "url": asset->url,
        "metadata": asset->metadata {
          lqip,
          dimensions
        }
      }
    }
  },
  rating,
  reviewCount,
  ratingLabel,
  reviewsUrl,
  quickFacts{
    durationText,
    availabilityText,
    meetingLocation,
    startTime,
    returnTime,
    language,
    groupType,
    maxCapacity
  },
  highlights[]{
    icon,
    title,
    description
  },
  tourDetails[]{
    label,
    value,
    icon
  },
  itinerary[]{
    time,
    title,
    description,
    tag,
    image{
      asset,
      "url": asset->url,
      "metadata": asset->metadata {
        lqip,
        dimensions
      }
    }
  },
  included,
  notIncluded,
  faqs[]{
    question,
    answer
  },
  boat->{
    name,
    coverImage{
      "url": asset->url,
      alt,
      "metadata": asset->metadata { lqip }
    },
    gallery[]{
      "url": asset->url,
      alt,
      "metadata": asset->metadata { lqip }
    },
    amenities,
    specs{ buildYear, capacity, cabins, wc, length, crew }
  },
  host{
    name,
    title,
    photo{
      asset,
      "url": asset->url,
      "metadata": asset->metadata {
        lqip,
        dimensions
      }
    },
    note
  },
  whyYouWillLove{
    title,
    text
  },
  whereSection{
    enabled,
    heading,
    meetingPointLabel,
    meetingPointAddress,
    mapEmbedUrl,
    locationMapLink,
    openInMapsLabel
  },
  pickupPoints[]{
    name,
    address,
    description,
    isDefault
  },
  mealMenu{
    enabled,
    sectionTitle,
    description,
    options[]{ key, label, description }
  },
  foodMenu{
    enabled,
    sectionTitle,
    intro,
    items[]{
      title,
      excerpt,
      priceLabel,
      metaLine1,
      metaLine2,
      image{ asset, alt },
      detail[]
    }
  },
  _updatedAt,
  ticketClasses[]{
    key,
    label,
    description,
    badge,
    bullets,
    classImage{
      asset,
      alt,
      "url": asset->url,
      "metadata": asset->metadata { lqip, dimensions }
    },
    classImages[]{
      asset,
      alt,
      caption,
      "url": asset->url,
      "metadata": asset->metadata { lqip, dimensions }
    },
    pricesByAge[]{
      ageKey,
      ageLabel,
      minAge,
      maxAge,
      price
    },
    dateRangePrices[]{
      label,
      start,
      end,
      pricesByAge[]{
        ageKey,
        ageLabel,
        minAge,
        maxAge,
        price
      }
    }
  },
  bookingRules{ show, title, bullets },
  baseCapacity{ ecoCapacity, premiumCapacity, firstCapacity },
  availabilityOverrides[]{
    date,
    eco,
    premium,
    first,
    note
  },
  availability{
    enabled,
    defaultAvailable,
    dateRanges[]{ start, end, available },
    specificDates[]{
      date,
      enabled,
      defaultAvailable,
      available,
      priceOverrides{ adultPrice, childPrice, infantPrice },
      classPriceOverrides[]{ classKey, adultPrice, childPrice, infantPrice },
      classAvailability[]{ classKey, status }
    }
  },
  seasonRules[]{
    name,
    start,
    end,
    multiplier,
    classAdjustments[]{
      classKey,
      adultAdjustment,
      childAdjustment,
      infantAdjustment
    }
  },
  deposit{
    enabled,
    type,
    value
  },
  cashPaymentEnabled,
  singlePrice,
  ticketBoatName,
  privateTour,
  privateTourPrice,
  ${PRIVATE_BOATS_GROQ},
  extras[]{
    "key": _key,
    title,
    description,
    price,
    priceType,
    icon,
    image{
      asset,
      alt,
      "url": asset->url,
      "metadata": asset->metadata { lqip, dimensions }
    },
    requiresNote,
    noteLabel
  },
  bookingCard{
    fromText,
    ctaText,
    urgencyText,
    trustBadges
  },
  reviewsSection{
    enabled,
    reviewCount,
    ratingValue,
    ratingDots,
    sourceLabel,
    moreLinkText,
    moreLinkUrl,
    items[]{
      name,
      title,
      description,
      rating,
      avatar{
        asset,
        "url": asset->url,
        "metadata": asset->metadata {
          lqip,
          dimensions
        }
      }
    }
  },
  translations
}`

export const tourByLocaleSlugQuery = `*[_type == "tour" && (
  ($locale == "tr" && slug.current == $slug) ||
  ($locale == "en" && (
    translations.en.slug.current == $slug ||
    (!defined(translations.en.slug.current) && slug.current == $slug)
  )) ||
  ($locale == "de" && (
    translations.de.slug.current == $slug ||
    (!defined(translations.de.slug.current) && slug.current == $slug)
  )) ||
  ($locale == "ru" && (
    translations.ru.slug.current == $slug ||
    (!defined(translations.ru.slug.current) && slug.current == $slug)
  ))
)][0] {
  _id,
  title,
  "slug": slug.current,
  // hreflang alternates için: her dilin KENDİ slug'u (EN/DE farklı
  // slug kullanıyorsa /en/tour/<tr-slug> gibi 404 veren bir alternate
  // üretilmesini önler — bkz. lib/seo/alternateLanguages.ts).
  "localeSlugs": {
    "tr": slug.current,
    "en": coalesce(translations.en.slug.current, slug.current),
    "de": coalesce(translations.de.slug.current, slug.current),
    "ru": coalesce(translations.ru.slug.current, slug.current)
  },
  // "Talepler yoğun" uyarısı yalnızca popüler turda gösterilsin diye —
  // kartlardaki "EN POPÜLER" rozetini süren alanın aynısı.
  isPopular,
  shortDescription,
  seo{
    metaTitle,
    metaDescription,
    keywords,
    noIndex,
    ogImage{
      asset,
      alt,
      "url": asset->url,
      "metadata": asset->metadata {
        lqip,
        dimensions
      }
    }
  },
  description,
  mainImage{
    asset,
    "url": asset->url,
    "metadata": asset->metadata {
      lqip,
      dimensions
    }
  },
  gallery[]{
    asset,
    "url": asset->url,
    "metadata": asset->metadata {
      lqip,
      dimensions
    }
  },
  tourVideo{
    enabled,
    showFirst,
    type,
    youtubeUrl,
    vimeoUrl,
    caption,
    "fileUrl": file.asset->url,
    poster{
      asset,
      "url": asset->url,
      "metadata": asset->metadata {
        lqip,
        dimensions
      }
    }
  },
  reelsSection{
    enabled,
    sectionTitle,
    items[]{
      caption,
      "videoUrl": video.asset->url,
      poster{
        asset,
        "url": asset->url,
        "metadata": asset->metadata {
          lqip,
          dimensions
        }
      }
    }
  },
  rating,
  reviewCount,
  ratingLabel,
  reviewsUrl,
  quickFacts{
    durationText,
    availabilityText,
    meetingLocation,
    startTime,
    returnTime,
    language,
    groupType,
    maxCapacity
  },
  highlights[]{
    icon,
    title,
    description
  },
  tourDetails[]{
    label,
    value,
    icon
  },
  itinerary[]{
    time,
    title,
    description,
    tag,
    image{
      asset,
      "url": asset->url,
      "metadata": asset->metadata {
        lqip,
        dimensions
      }
    }
  },
  included,
  notIncluded,
  faqs[]{
    question,
    answer
  },
  boat->{
    name,
    coverImage{
      "url": asset->url,
      alt,
      "metadata": asset->metadata { lqip }
    },
    gallery[]{
      "url": asset->url,
      alt,
      "metadata": asset->metadata { lqip }
    },
    amenities,
    specs{ buildYear, capacity, cabins, wc, length, crew }
  },
  host{
    name,
    title,
    photo{
      asset,
      "url": asset->url,
      "metadata": asset->metadata {
        lqip,
        dimensions
      }
    },
    note
  },
  whyYouWillLove{
    title,
    text
  },
  whereSection{
    enabled,
    heading,
    meetingPointLabel,
    meetingPointAddress,
    mapEmbedUrl,
    locationMapLink,
    openInMapsLabel
  },
  pickupPoints[]{
    name,
    address,
    description,
    isDefault
  },
  mealMenu{
    enabled,
    sectionTitle,
    description,
    options[]{ key, label, description }
  },
  foodMenu{
    enabled,
    sectionTitle,
    intro,
    items[]{
      title,
      excerpt,
      priceLabel,
      metaLine1,
      metaLine2,
      image{ asset, alt },
      detail[]
    }
  },
  _updatedAt,
  ticketClasses[]{
    key,
    label,
    description,
    badge,
    bullets,
    classImage{
      asset,
      alt,
      "url": asset->url,
      "metadata": asset->metadata { lqip, dimensions }
    },
    classImages[]{
      asset,
      alt,
      caption,
      "url": asset->url,
      "metadata": asset->metadata { lqip, dimensions }
    },
    pricesByAge[]{
      ageKey,
      ageLabel,
      minAge,
      maxAge,
      price
    },
    dateRangePrices[]{
      label,
      start,
      end,
      pricesByAge[]{
        ageKey,
        ageLabel,
        minAge,
        maxAge,
        price
      }
    }
  },
  bookingRules{ show, title, bullets },
  baseCapacity{ ecoCapacity, premiumCapacity, firstCapacity },
  availabilityOverrides[]{
    date,
    eco,
    premium,
    first,
    note
  },
  availability{
    enabled,
    defaultAvailable,
    dateRanges[]{ start, end, available },
    specificDates[]{
      date,
      enabled,
      defaultAvailable,
      available,
      priceOverrides{ adultPrice, childPrice, infantPrice },
      classPriceOverrides[]{ classKey, adultPrice, childPrice, infantPrice },
      classAvailability[]{ classKey, status }
    }
  },
  seasonRules[]{
    name,
    start,
    end,
    multiplier,
    classAdjustments[]{
      classKey,
      adultAdjustment,
      childAdjustment,
      infantAdjustment
    }
  },
  deposit{
    enabled,
    type,
    value
  },
  cashPaymentEnabled,
  singlePrice,
  ticketBoatName,
  privateTour,
  privateTourPrice,
  ${PRIVATE_BOATS_GROQ},
  extras[]{
    "key": _key,
    title,
    description,
    price,
    priceType,
    icon,
    image{
      asset,
      alt,
      "url": asset->url,
      "metadata": asset->metadata { lqip, dimensions }
    },
    requiresNote,
    noteLabel
  },
  bookingCard{
    fromText,
    ctaText,
    urgencyText,
    trustBadges
  },
  reviewsSection{
    enabled,
    reviewCount,
    ratingValue,
    ratingDots,
    sourceLabel,
    moreLinkText,
    moreLinkUrl,
    items[]{
      name,
      title,
      description,
      rating,
      avatar{
        asset,
        "url": asset->url,
        "metadata": asset->metadata {
          lqip,
          dimensions
        }
      }
    }
  },
  translations
}`

/** Tour capacity only – for GET /api/availability (by _id or any locale slug, same as booking tour resolution). */
export const tourForAvailabilityQuery = `*[_type == "tour" && (
  _id == $tourId ||
  slug.current == $tourId ||
  translations.en.slug.current == $tourId ||
  translations.de.slug.current == $tourId
)][0] {
  _id,
  "slug": slug.current,
  baseCapacity{ ecoCapacity, premiumCapacity, firstCapacity },
  availabilityOverrides[]{ date, eco, premium, first, note }
}`

/** Admin: tüm turlar liste (dropdown + kapak eşlemesi). */
export const toursListForAdminQuery = `*[_type == "tour" && defined(slug.current)] | order(title asc) {
  _id,
  title,
  "slug": slug.current,
  mainImage{ asset }
}`

/** Admin: tur kapak görselleri – _id listesi ile. */
export const tourCoversByIdsQuery = `*[_type == "tour" && _id in $ids] {
  _id,
  mainImage{ asset }
}`

/** Admin: tek tur – başlık + bilet sınıfları (manuel rezervasyon formu). */
export const tourClassesForAdminQuery = `*[_type == "tour" && (_id == $tourId || slug.current == $tourId)][0] {
  _id,
  title,
  ticketClasses[]{ key, label },
  mealMenu{
    enabled,
    sectionTitle,
    description,
    options[]{ key, label }
  }
}`

/** Tour kapak görseli, toplanma, süre, galeri, kapora, dahil/dahil değil – voucher için. */
export const tourImageAndPickupQuery = `*[_type == "tour" && (_id == $tourId || slug.current == $tourId)][0] {
  mainImage{ asset },
  "gallery": gallery[0...3][].asset,
  "durationLabel": quickFacts.durationText,
  "meetingPoint": coalesce(whereSection.meetingPointAddress, quickFacts.meetingLocation),
  quickFacts{ meetingLocation, startTime, returnTime, durationText },
  whereSection{ meetingPointAddress, locationMapLink, mapEmbedUrl },
  deposit{ enabled, type, value },
  included,
  notIncluded
}`

export const siteSettingsQuery = `*[_type == "siteSettings"][0] {
  siteName,
  tagline,
  seo{
    metaTitle,
    metaDescription
  },
  logo{
    asset,
    "url": asset->url,
    "metadata": asset->metadata {
      lqip,
      dimensions
    }
  },
  favicon{
    asset
  },
  headerNav[]{
    label,
    labelEn,
    labelDe,
    href
  },
  cta{
    text,
    textEn,
    textDe,
    href
  },
  announcementBar{
    enabled,
    text,
    textEn,
    textDe,
    icon,
    linkUrl
  },
  headerLanguages[]{
    code,
    label,
    comingSoon,
    comingSoonBadge{
      asset,
      "url": asset->url,
      "metadata": asset->metadata { lqip, dimensions }
    },
    flag{
      asset,
      "url": asset->url,
      "metadata": asset->metadata { lqip, dimensions }
    }
  },
  footerNav[]{
    label,
    labelEn,
    labelDe,
    href
  },
  legalNav[]{
    label,
    labelEn,
    labelDe,
    href
  },
  "cookiePolicyPath": select(
    defined(cookiePolicyPage->slug.current) => "/yasal/" + cookiePolicyPage->slug.current
  ),
  contactInfo{
    phone,
    whatsapp,
    email,
    address
  },
  socialLinks[]{
    platform,
    href
  }
}`

/** TravelAgency JSON-LD: logo, favicon, isteğe bağlı özel görseller */
export const siteSettingsTravelAgencyImagesQuery = `*[_type == "siteSettings"][0]{
  logo{ asset },
  favicon{ asset },
  richResultsImages[]{ asset }
}`

/** Ana sayfa hero URL’leri (JSON-LD yedeği) */
export const homePageHeroImageUrlsQuery = `*[_type == "homePage"][0]{
  "heroImageUrl": heroImage.asset->url,
  "heroImageMobileUrl": heroImageMobile.asset->url
}`

/** Çerez bildirimi: yalnızca politikası URL’si (hafif sorgu) */
export const siteSettingsCookiePolicyQuery = `*[_type == "siteSettings"][0]{
  "cookiePolicyPath": select(
    defined(cookiePolicyPage->slug.current) => "/yasal/" + cookiePolicyPage->slug.current
  )
}`

/** Sabit WhatsApp butonu */
export const siteSettingsWhatsappQuery = `*[_type == "siteSettings"][0]{
  "whatsapp": contactInfo.whatsapp
}`

/** Yardım merkezinin sonundaki iletişim seçenekleri — iletişim sayfasındaki numara ve saatler. */
export const helpContactQuery = `{
  "phone": *[_id == "contactPage"][0].phone,
  "whatsapp": coalesce(*[_type == "siteSettings"][0].contactInfo.whatsapp, *[_id == "contactPage"][0].whatsapp),
  "businessHours": *[_id == "contactPage"][0].businessHours
}`

/** Anasayfa "Sizden Gelenler" bölümündeki Instagram butonu — footer'daki aynı
 * Instagram hesabının linkini ve (varsa) takipçi sayısını kullanır. */
export const siteFooterInstagramQuery = `*[_type == "siteFooter"][0]{
  "instagram": social.items[platform == "instagram" && enabled != false][0]{
    href,
    followerCount
  }
}`

/** Footer logosunu header ile aynı kaynaktan (siteSettings) hizalamak için hafif sorgu */
export const siteSettingsLogoQuery = `*[_type == "siteSettings"][0]{
  siteName,
  logo{
    asset,
    alt,
    "url": asset->url
  }
}`

export const blogsListQuery = `*[_type == "blog"] | order(publishedAt desc) {
  _id,
  title,
  "slug": slug.current,
  excerpt,
  coverImage{
    asset,
    "url": asset->url,
    "metadata": asset->metadata { lqip, dimensions },
    alt
  },
  "author": coalesce(authorName, author),
  "publishDate": coalesce(publishedAt, publishDate),
  readingTime,
  readTime,
  category,
  tags,
  translations,
  seo{ metaTitle, metaDescription }
}`

export const blogPageMetaQuery = `*[_type == "blogPage"][0]{
  seo{ metaTitle, metaDescription },
  pageTranslations
}`

export const blogPageQuery = `*[_type == "blogPage"][0] {
  seo{ metaTitle, metaDescription },
  heroTitle,
  heroHighlightTitlePart,
  heroDescription,
  heroImage{
    asset,
    "url": asset->url,
    "metadata": asset->metadata { lqip, dimensions },
    alt
  },
  pageTranslations
}`

/**
 * Blog yazılarının altındaki yazar/kaptan kartı. Sanity'de blog yazarı için
 * yalnızca isim (string) var — fotoğraflı tek gerçek kişi kaydı turların
 * `host` alanı, o yüzden kaynak orası. Popüler tur öne alınır.
 * Biyografi: önce `host.note` (bu iş için doğru alan, şu an boş), yoksa
 * turun birinci ağızdan "neden seveceksiniz" metni.
 */
export const blogAuthorCardQuery = `*[_type == "tour" && defined(host.name) && defined(host.photo.asset)]
  | order(coalesce(isPopular, false) desc, _updatedAt desc)[0]{
  "name": host.name,
  "title": host.title,
  "note": coalesce(host.note, whyYouWillLove.text),
  "photoUrl": host.photo.asset->url
}`

export const blogBySlugQuery = `*[_type == "blog" && (
  slug.current == $slug ||
  translations.en.slug.current == $slug ||
  translations.de.slug.current == $slug
)][0] {
  _id,
  title,
  "slug": slug.current,
  excerpt,
  content,
  coverImage{
    asset,
    "url": asset->url,
    "metadata": asset->metadata { lqip, dimensions },
    alt
  },
  "author": coalesce(authorName, author),
  authorName,
  "publishDate": coalesce(publishedAt, publishDate),
  readingTime,
  readTime,
  category,
  tags,
  translations,
  seo{ metaTitle, metaDescription, ogImage },
  _createdAt,
  _updatedAt
}`

export const homePageHeroQuery = `*[_type == "homePage"][0] {
  seo{
    metaTitle,
    metaDescription
  },
  hero{
    eyebrow,
    topBadgeText,
    heading,
    subheading,
    heroBadgeEnabled,
    primaryCta{ label, href },
    secondaryCta{ label, href },
    "heroImageUrl": heroImage.asset->url,
    "heroImageAlt": heroImage.alt,
    "heroImageMobileUrl": heroImageMobile.asset->url
  },
  featureBar[0...4]{
    icon,
    title,
    description
  },
  popularToursSection{
    enabled,
    title,
    subtitle,
    "items": items[]->{
      _id,
      title,
      "slug": slug.current,
      shortDescription,
      "durationLabel": quickFacts.durationText,
      "departureLabel": quickFacts.meetingLocation,
      // Özel turda kart fiyatı grup fiyatı ya da en ucuz teknenin fiyatıdır (bkz. lib/sanity/privateBoatsGroq.ts).
      ${TOUR_CARD_PRICE_GROQ},
      "privateTour": privateTour == true && privateTourPrice > 0,
      cardDiscount{ enabled, percentage },
      rating,
      reviewCount,
      reviewsUrl,
      isPopular,
      mainImage{ asset, alt },
      translations
    }
  },
  classesSection{
    enabled,
    heading,
    subtitle,
    items[]{
      key,
      label,
      description,
      bullets,
      classImages[]{
        asset,
        alt,
        caption,
        "url": asset->url,
        "metadata": asset->metadata { lqip, dimensions }
      }
    }
  },
  "classesAutoFromTour": *[_type == "tour" && count(ticketClasses[defined(classImages) || defined(classImage)]) > 0]
    | order(coalesce(isPopular, false) desc, _updatedAt desc)[0]{
    ticketClasses[]{
      key,
      label,
      description,
      bullets,
      classImage{
        asset,
        alt,
        "url": asset->url,
        "metadata": asset->metadata { lqip, dimensions }
      },
      classImages[]{
        asset,
        alt,
        caption,
        "url": asset->url,
        "metadata": asset->metadata { lqip, dimensions }
      }
    }
  },
  popularYachtsSection{
    enabled,
    title,
    subtitle,
    ctaButton{ label, href },
    "items": items[]->{
      _id,
      name,
      "slug": slug.current,
      isActive,
      yachtType,
      isFeatured,
      badges,
      included,
      sailingLicenceRequired,
      priceFrom,
      "overnightTotalPrice": coalesce(overnightTotalPrice, overnightPriceFrom),
      currency,
      dailyRentalEnabled,
      overnightRentalEnabled,
      overnightNightPricing[]{ price },
      marina,
      "locationTitle": location->title,
      "locationSlug": location->slug.current,
      specifications{ length, cabins, capacity, buildYear, crew },
      mainImage{ asset, alt }
    }
  },
  aboutTeaser{
    enabled,
    heading,
    body,
    "imageUrl": image.asset->url,
    "imageAlt": image.alt,
    "imageWidth": image.asset->metadata.dimensions.width,
    "imageHeight": image.asset->metadata.dimensions.height,
    primaryCta{ label, href },
    secondaryCta{ label, href }
  },
  blogSection{
    enabled,
    heading,
    subtitle,
    "posts": posts[]->{
      _id,
      title,
      "slug": slug.current,
      excerpt,
      "publishDate": coalesce(publishedAt, publishDate),
      // Kartlarda "· 4 dk okuma" için — blog liste/detay sorgularında zaten vardı.
      readingTime,
      readTime,
      coverImage{ asset, alt },
      translations
    },
    ctaButton{ label, href }
  },
  routeSection{
    enabled,
    heading,
    description,
    ctaButton{ label, href },
    locations[0...4]{
      name,
      location,
      image{ asset, alt }
    }
  },
  loyaltyBanner{
    enabled,
    "imageUrl": image.asset->url,
    "imageAlt": image.alt,
    href
  },
  instagramSection{
    enabled,
    heading,
    description,
    instagramUrl,
    ctaText,
    "posts": posts[0...4][]{
      "imageUrl": image.asset->url,
      "imageAlt": coalesce(alt, image.alt),
      postUrl
    }
  },
  pageTranslations
}`

// Taslak veya yayımlanmış Contact Page (singleton: _id contactPage / drafts.contactPage)
export const contactPageQuery = `coalesce(
  *[_id == "drafts.contactPage"][0],
  *[_id == "contactPage"][0]
) {
  title,
  metaTitle,
  metaDescription,
  intro,
  form{
    submitLabel,
    successMessage
  },
  contactCards[]{
    type,
    label,
    value,
    href,
    highlight
  },
  officeAddress,
  businessHours,
  email,
  phone,
  whatsapp,
  instagramUrl,
  youtubeUrl,
  youtubeLabel,
  instagramLabel,
  mapEmbedUrl,
  locationMapLink,
  locationTitle,
  showPopularTours,
  popularToursTitle,
  // Elle seçilen popularTours referansları yerine kayıtlı TÜM turları
  // gösteriyoruz (iletişim sayfasındaki bu bölüm için editörün her yeni turu
  // ayrıca seçmesine gerek kalmasın).
  "popularTours": *[_type == "tour"] | order(title asc) {
    _id,
    title,
    "slug": slug.current,
    shortDescription,
    "durationLabel": quickFacts.durationText,
    "departureLabel": quickFacts.meetingLocation,
    // Özel turda kart fiyatı grup fiyatı ya da en ucuz teknenin fiyatıdır (bkz. lib/sanity/privateBoatsGroq.ts).
    ${TOUR_CARD_PRICE_GROQ},
    "privateTour": privateTour == true && privateTourPrice > 0,
    cardDiscount{ enabled, percentage },
    rating,
    reviewCount,
    reviewsUrl,
    isPopular,
    mainImage{
      asset,
      "url": asset->url,
      "metadata": asset->metadata { lqip, dimensions },
      alt
    },
    translations
  },
  pageTranslations
}`

export const toursListQuery = `*[_type == "tour"] | order(title asc) {
  _id,
  title,
  "slug": slug.current,
  shortDescription,
  rating,
  reviewCount,
  reviewsUrl,
  isPopular,
  mainImage{
    asset,
    alt
  },
  "departureLabel": quickFacts.meetingLocation,
  "durationLabel": quickFacts.durationText,
  // Özel turda kart fiyatı grup fiyatı ya da en ucuz teknenin fiyatıdır (bkz. lib/sanity/privateBoatsGroq.ts).
  ${TOUR_CARD_PRICE_GROQ},
  "privateTour": privateTour == true && privateTourPrice > 0,
  // Kategori seçilmemiş eski turlar: özel tur açıksa "private", değilse "daily".
  "category": coalesce(category, select(privateTour == true => "private", "daily")),
  cardDiscount{ enabled, percentage },
  translations
}`

/** Anasayfadaki popüler turlar sırası (/CMS + locale); turlar sayfası listesi bu sırayı takip eder. */
export const homePopularToursOrderQuery = `*[_type == "homePage"][0] {
  popularToursSection{
    enabled,
    items
  },
  pageTranslations
}`

/**
 * Anasayfa "Misafirlerimizin Kaleminden" bölümü: tüm turlardaki yorumları
 * tek listede toplamak için — her yorum kendi turunun başlığı/slug'ı ve
 * reviewsUrl'i ile birlikte gelir (flatten işlemi kod tarafında yapılır).
 */
export const homeReviewsQuery = `*[
  _type == "tour" &&
  defined(reviewsSection) &&
  reviewsSection.enabled == true &&
  count(reviewsSection.items) > 0
]{
  _id,
  title,
  "slug": slug.current,
  reviewsUrl,
  reviewsSection{
    reviewCount,
    ratingValue,
    sourceLabel,
    items[]{
      name,
      title,
      description,
      rating,
      avatar{
        asset,
        "url": asset->url,
        metadata{ lqip, dimensions{ width, height } }
      }
    }
  }
}`

export const toursPageQuery = `*[_type == "toursPage"][0] {
  "slug": slug.current,
  titleTop,
  titleBottom
}`

export const yachtRentalsPageQuery = `*[_type == "yachtRentalsPage"][0] {
  "slug": slug.current,
  titleTop,
  titleBottom,
  intro,
  emptyStateMessage,
  seo{
    title,
    description
  }
}`

export const yachtDepositPageQuery = `coalesce(
  *[_id == "drafts.yachtDepositPage"][0],
  *[_id == "yachtDepositPage"][0]
) {
  enabled,
  depositAmount,
  charterDateStart,
  charterDateEnd,
  titleTop,
  titleBottom,
  intro,
  bullets,
  seo{ title, description },
  pageTranslations,
  yacht->{
    _id,
    name,
    "slug": slug.current,
    yachtType,
    locationTitle,
    marina,
    mainImage{
      alt,
      "url": asset->url
    },
    specifications{
      capacity,
      length,
      cabins
    }
  }
}`

/** Koylar sayfası: başlık ve açıklama (items ayrı veya covesList ile doldurulur) */
export const covesPageQuery = `*[_type == "covesPage"][0] {
  title,
  description,
  metaTitle,
  metaDescription,
  pageTranslations,
  "items": items[]->{
    _id,
    title,
    "slug": slug.current,
    description,
    image { asset, alt },
    order,
    locationTag,
    translations
  }
}`

/** Tüm koylar, sıra ve başlığa göre (sayfa items boşsa bunu kullan) */
export const covesListQuery = `*[_type == "cove"] | order(coalesce(order, 999) asc, title asc) {
  _id,
  title,
  "slug": slug.current,
  description,
  image { asset, alt },
  order,
  locationTag,
  translations
}`

/** Koy detay sayfası: herhangi bir dildeki slug ile eşleşir (TR veya çeviri slug'ı). */
export const coveBySlugQuery = `*[_type == "cove" && (
  slug.current == $slug ||
  translations.en.slug.current == $slug ||
  translations.de.slug.current == $slug ||
  translations.ru.slug.current == $slug
)][0] {
  _id,
  _updatedAt,
  title,
  "slug": slug.current,
  description,
  image { asset, alt },
  locationTag,
  content,
  gallery[] { asset, alt },
  highlights,
  activities,
  travelTime,
  bestTime,
  location,
  faqs[] { question, answer },
  "relatedTourIds": relatedTours[]._ref,
  seo { metaTitle, metaDescription, ogImage { asset } },
  translations
}`

/** Koy detay sayfasının altındaki "Diğer koylar" şeridi. */
export const otherCovesQuery = `*[_type == "cove" && defined(slug.current) && _id != $id] | order(coalesce(order, 999) asc, title asc)[0...3] {
  _id,
  title,
  "slug": slug.current,
  description,
  image { asset, alt },
  locationTag,
  translations
}`

/** Sitemap: koy slug'ları dile göre. */
export const coveSlugRowsForLocalesQuery = `*[_type == "cove" && defined(slug.current)] {
  "tSlug": slug.current,
  "enSlug": translations.en.slug.current,
  "deSlug": translations.de.slug.current,
  "ruSlug": translations.ru.slug.current,
  "image": image.asset->url,
  _updatedAt
}`

export const footerQuery = `*[_type == "homePage"][0] {
  contactQuick{
    email,
    phone,
    whatsappNumber,
    address
  }
}`

/** Minimal contact fields for homepage help banner (matches footer CMS). */
export const siteFooterContactQuery = `*[_type == "siteFooter"][0]{
  contact {
    email,
    phone,
    chatValue,
    openingValue,
    openingValueEn,
    openingValueDe
  }
}`

/** Footer'daki "TOP RATED" rozetiyle aynı gerçek sayılar (siteFooter tekil
    belgesi) — Hakkımızda sayfasındaki güven rozeti şeridi için, tüm footer
    belgesini çekmeden sadece ilgili alanlar. */
export const siteTrustStatsQuery = `*[_type == "siteFooter"][0] {
  topRated {
    enabled,
    ratingValue,
    ratingMax,
    reviewCount
  }
}`

export const siteFooterQuery = `*[_type == "siteFooter"][0] {
  brandName,
  logo {
    asset,
    "url": asset->url,
    alt
  },
  topRated {
    enabled,
    label,
    labelEn,
    labelDe,
    ratingValue,
    ratingMax,
    reviewCount
  },
  contact {
    email,
    phone,
    addressTitle,
    addressTitleEn,
    addressTitleDe,
    addressLines,
    chatTitle,
    chatTitleEn,
    chatTitleDe,
    chatValue,
    openingTitle,
    openingTitleEn,
    openingTitleDe,
    openingValue,
    openingValueEn,
    openingValueDe
  },
  explore {
    title,
    titleEn,
    titleDe,
    links[] {
      label,
      labelEn,
      labelDe,
      href,
      openInNewTab
    }
  },
  social {
    title,
    titleEn,
    titleDe,
    items[] {
      platform,
      href,
      enabled
    }
  },
  brag {
    enabled,
    title,
    titleEn,
    titleDe,
    badges[] {
      type,
      enabled,
      alt,
      altEn,
      altDe,
      href,
      image { asset, "url": asset->url },
      "imageUrl": image.asset->url
    }
  },
  legalLinks {
    items[] {
      label,
      labelEn,
      labelDe,
      href,
      enabled
    }
  },
  footerLegal {
    copyrightText,
    copyrightTextEn,
    copyrightTextDe,
    companyLine1,
    companyLine1En,
    companyLine1De,
    companyLine2,
    companyLine2En,
    companyLine2De,
    secure3dLabel,
    secure3dLabelEn,
    secure3dLabelDe,
    etbisUrl,
    etbisQr{ asset }
  },
  craftedBy {
    name,
    linkedInUrl
  }
}`

export const aboutPageMetaQuery = `*[_type == "aboutPage"][0]{
  seo{ metaTitle, metaDescription },
  pageTranslations
}`

export const aboutPageQuery = `*[_type == "aboutPage"][0] {
  "slug": slug.current,
  seo{ metaTitle, metaDescription },
  pageTranslations,
  titleTop,
  titleBottom,
  heroLogo { asset, alt },
  coverImage { asset, hotspot, crop, alt, caption },
  intro,
  sectionTitle,
  sectionSubtitle,
  sectionBody,
  timelineTitle,
  timelineDescription,
  boats[] {
    year,
    name,
    description,
    order,
    isActive,
    image { asset, alt }
  }
}`

/** Yasal sayfa slug ile (TR / EN / DE slug eşlemesi; çeviriler birleştirme için projeksiyonda) */
export const legalPageBySlugQuery = `*[_type == "legalPage" && (
  slug.current == $slug ||
  translations.en.slug.current == $slug ||
  translations.de.slug.current == $slug
)][0] {
  _id,
  title,
  "slug": slug.current,
  seoTitle,
  seoDescription,
  content,
  updatedAt,
  translations
}`

/** Sık Sorulanlar sayfası (singleton) */
export const faqPageQuery = `*[_type == "faqPage"][0] {
  seo {
    metaTitle,
    metaDescription
  },
  cover {
    heading,
    description,
    image { asset, alt }
  },
  sections[] {
    sectionTitle,
    items[] {
      question,
      answer
    }
  }
}`

/** Tekne menüsü — tüm ürünler */
export const menuItemsQuery = `*[_type == "menuItem"] | order(category asc, title asc) {
  _id,
  title,
  category,
  price,
  description,
  inStock,
  image{
    asset,
    "url": asset->url,
    "createdAt": asset->_createdAt,
    "metadata": asset->metadata { lqip, dimensions },
    alt
  }
}`

/**
 * Footer "En Popüler Turlarımız" sütunu: ana sayfadaki popüler turlar
 * bölümüyle AYNI seçki (Sanity'de editörün sıraladığı liste) — sadece
 * başlık/slug/çeviri; ayrı bir veri kaynağı uydurulmuyor.
 */
export const footerPopularToursQuery = `*[_type == "homePage"][0]{
  "enabled": popularToursSection.enabled,
  "items": popularToursSection.items[]->{
    _id,
    title,
    "slug": slug.current,
    translations
  }
}`

const TOUR_CARD_FIELDS = `
  _id,
  title,
  "slug": slug.current,
  shortDescription,
  "durationLabel": quickFacts.durationText,
  "departureLabel": quickFacts.meetingLocation,
  // Özel turda kart fiyatı grup fiyatı ya da en ucuz teknenin fiyatıdır (bkz. lib/sanity/privateBoatsGroq.ts).
  ${TOUR_CARD_PRICE_GROQ},
  "privateTour": privateTour == true && privateTourPrice > 0,
  cardDiscount{ enabled, percentage },
  rating,
  reviewCount,
  reviewsUrl,
  isPopular,
  mainImage{ asset, alt },
  translations
`

/** Tur detayının altındaki bölüm: mevcut tur hariç en fazla 8 tur (popüler olanlar önce). */
export const otherToursForTourPageQuery = `*[_type == "tour" && slug.current != $excludeSlug && defined(slug.current)] | order(isPopular desc, _createdAt desc) [0...8] {
  ${TOUR_CARD_FIELDS}
}`

/** Yat detayındaki "Bu tekne için önerilen turlar": bu teknenin seçilebildiği özel turlar ve yatta elle seçilenler. */
export const toursForYachtQuery = `*[_type == "tour" && defined(slug.current) && (
  slug.current in $relatedSlugs || (privateTour == true && $yachtId in privateBoats[].yacht._ref)
)] | order(isPopular desc, _createdAt desc) [0...8] {
  ${TOUR_CARD_FIELDS}
}`

/** Feribot hattı detay sayfası (örn. /feribot/cesme-sakiz) */
export const ferryRouteQuery = `*[_type == "ferryRoute" && slug.current == $slug][0]{
  _id,
  title,
  cardDescription,
  "slug": slug.current,
  isActive,
  seo,
  mainImage{
    asset,
    "url": asset->url,
    "metadata": asset->metadata { lqip, dimensions }
  },
  gallery[]{
    asset,
    "url": asset->url,
    "metadata": asset->metadata { lqip, dimensions },
    alt
  },
  durationLabel,
  routeLabel,
  departurePort,
  arrivalPort,
  currency,
  ageTiers,
  cashNote,
  extraFees,
  bookingBullets,
  ctaButtonLabel,
  whatsappMessage,
  aboutTitle,
  aboutBody,
  video,
  knowBeforeYouGoTitle,
  knowBeforeYouGo,
  included,
  notIncluded,
  faqs,
  translations
}`

/** Feribot biletleri listeleme sayfası (/feribot) — tüm yayındaki hatlar, kart görünümü için. */
export const ferryRoutesListQuery = `*[_type == "ferryRoute" && isActive != false] | order(order asc, title asc){
  _id,
  title,
  cardDescription,
  "slug": slug.current,
  mainImage{
    asset,
    "url": asset->url,
    "metadata": asset->metadata { lqip, dimensions }
  },
  durationLabel,
  routeLabel,
  departurePort,
  arrivalPort,
  currency,
  ageTiers,
  translations
}`
