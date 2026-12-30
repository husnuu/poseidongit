import { notFound, permanentRedirect } from 'next/navigation'
import { privateTourStartingPrice } from '@/lib/sanity/privateBoats'
import type { Metadata } from 'next'
import { client, urlFor } from '@/lib/sanity'
import { tourCoverImageUrl } from '@/lib/sanityImage'
import {
  tourSlugRowsForLocalesQuery,
  siteFooterQuery,
  otherToursForTourPageQuery,
} from '@/lib/queries'
import OtherToursSection from '@/components/OtherToursSection'
import type { TourListItem } from '@/components/tours/TourCard'
import { buildWhatsAppLink } from '@/lib/whatsapp'
import { mergeTourForLocale, tourFieldHasManualTranslation } from '@/lib/i18n/mergeTourForLocale'
import { translateText } from '@/lib/i18n/runtimeTranslate'
import { withLocalePath } from '@/lib/i18n/paths'
import type { SiteLocale } from '@/lib/i18n/config'
import { isSiteLocale } from '@/lib/i18n/config'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import PhotoGrid from '@/components/PhotoGrid'
import { TourHeader } from '@/components/TourHeader'
import FAQAccordion from '@/components/FAQAccordion'
import IncludedNotIncluded from '@/components/IncludedNotIncluded'
import ItineraryTimeline from '@/components/ItineraryTimeline'
import HighlightsDetailsRow from '@/components/HighlightsDetailsRow'
import TourDescription from '@/components/TourDescription'
import HostBlock from '@/components/HostBlock'
import TourBookingSidebar from '@/components/booking/TourBookingSidebar'
import type { TourForBooking } from '@/lib/sanity/bookingTypes'
import ReviewsSection from '@/components/ReviewsSection'
import ReviewExcerptStrip from '@/components/ReviewExcerptStrip'
import { applyLiveRating, getGuestReviewsForTour, getLiveRatings } from '@/lib/reviews/public'
import WhereSection from '@/components/tour/WhereSection'
import TourKnowBefore from '@/components/tour/TourKnowBefore'
import { getTourKnowBefore, KNOW_BEFORE_HEADING } from '@/lib/i18n/tourKnowBefore'
import { isLunchIncludedTour } from '@/lib/i18n/tourLunchIncluded'
import TourReelsRail from '@/components/tour/TourReelsRail'
import ScrollReveal from '@/components/ui/ScrollReveal'
import JsonLd from '@/components/seo/JsonLd'
import {
  buildBreadcrumbSchema,
  buildFAQSchema,
  buildTourSchema,
  absoluteUrl,
  getSiteName,
} from '@/lib/seo'
import { alternateLanguageAbsoluteUrls } from '@/lib/seo/alternateLanguages'
import {
  getTour,
  buildGalleryHeroImages,
  buildItineraryTimelineItems,
  getVideoEmbedUrl,
} from '@/lib/sanity/getTourFull'
import { withBrandSuffix } from '@/lib/seo/brand'

function parseMetaKeywords(raw: string | null | undefined): string[] | undefined {
  if (!raw?.trim()) return undefined
  const list = raw.split(',').map((s) => s.trim()).filter(Boolean)
  return list.length ? list : undefined
}

/** Yayımlanmış turların slug'ları — 404 önlemek için sayfaların build/ISR'da bilinmesi gerekir */
export async function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') {
    // Dev'de static-path worker kaynaklı chunk bozulmalarını önlemek için kapalı.
    return []
  }
  const rows = await client.fetch<
    { tSlug?: string | null; enSlug?: string | null; deSlug?: string | null; ruSlug?: string | null }[]
  >(tourSlugRowsForLocalesQuery)
  const out: { locale: string; slug: string }[] = []
  for (const r of rows ?? []) {
    if (!r.tSlug) continue
    out.push({ locale: 'tr', slug: r.tSlug })
    // Çeviri slug'ı yoksa o dilde Türkçe slug kullanılır (sayfa anlık çeviriyle açılır).
    out.push({ locale: 'en', slug: r.enSlug || r.tSlug })
    out.push({ locale: 'de', slug: r.deSlug || r.tSlug })
    out.push({ locale: 'ru', slug: r.ruSlug || r.tSlug })
  }
  return out
}

/**
 * /en/tour/<türkçe-slug> gibi, o dilin kendi slug'u varken Türkçe slug ile
 * gelen istekleri doğru adrese kalıcı yönlendirir. Eskiden bu adresler 200
 * dönen boş bir "bulunamadı" sayfası (soft 404) üretiyordu.
 */
async function redirectToLocalizedTourSlug(slug: string, locale: SiteLocale): Promise<void> {
  if (locale === 'tr') return
  const localized = await client
    .fetch<string | null>(
      `*[_type == "tour" && slug.current == $slug][0]{
        "s": select(
          $locale == "en" => translations.en.slug.current,
          $locale == "de" => translations.de.slug.current,
          $locale == "ru" => translations.ru.slug.current
        )
      }.s`,
      { slug, locale }
    )
    .catch(() => null)
  if (localized && localized !== slug) permanentRedirect(withLocalePath(locale, `/tur/${localized}`))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}): Promise<Metadata> {
  const { slug, locale: loc } = await params
  // notFound() BURADA çağrılıyor (sayfa gövdesindeki notFound() yerine/ona ek
  // olarak): bu segmentte loading.tsx olduğu için sayfa gövdesi Suspense
  // içinde stream ediliyor — ilk baytlar (200) zaten gönderildikten SONRA
  // gövdedeki notFound() tetiklendiğinden HTTP durumu 200'de kalıyordu
  // (gerçek olmayan bir tur slug'ı bile 200 dönüyordu — "soft 404").
  // generateMetadata, gövde render/stream edilmeden ÖNCE çözüldüğü için
  // buradaki notFound() doğru 404 durum kodunu üretiyor.
  if (!isSiteLocale(loc)) notFound()
  const locale = loc as SiteLocale
  const tourUi = getTourPageUi(locale)
  const tour = await getTour(slug, locale)
  if (!tour) {
    await redirectToLocalizedTourSlug(slug, locale)
    notFound()
  }

  const metaTitleSource = tour.seo?.metaTitle?.trim() || tour.title
  // Marka soneki yalnızca başlık ~62 karakteri aşmayacaksa eklenir (Google kesmesin).
  const title = withBrandSuffix(metaTitleSource, locale)

  const descSource =
    tour.seo?.metaDescription?.trim() ||
    tour.shortDescription?.trim() ||
    tour.title
  const description =
    descSource.replace(/\s+/g, ' ').slice(0, 160) || tourUi.metaDescriptionFallback(tour.title)

  // hreflang: her dilin kendi slug'uyla (bkz. lib/queries.ts localeSlugs
  // projeksiyonu) — aksi halde EN/DE slug'ı TR'den farklı turlarda
  // 404 veren bir alternate üretilirdi.
  const localePaths: Partial<Record<SiteLocale, string>> = {}
  const ls = tour.localeSlugs
  if (ls) {
    for (const [loc, localeSlug] of Object.entries(ls) as [SiteLocale, string | null | undefined][]) {
      if (localeSlug) localePaths[loc] = withLocalePath(loc, `/tur/${localeSlug}`)
    }
  }

  // Kanonik adres her zaman o dilin kendi slug'u (aynı tur iki adresten açılsa da tek URL indekslenir).
  const url = absoluteUrl(localePaths[locale] ?? withLocalePath(locale, `/tur/${slug}`))

  const ogImageAsset = tour.seo?.ogImage?.asset ?? tour.mainImage?.asset
  const image =
    ogImageAsset != null ? urlFor(ogImageAsset).width(1200).height(630).url() : undefined
  const ogImageAlt = tour.seo?.ogImage?.alt?.trim() || tour.title

  const keywords = parseMetaKeywords(tour.seo?.keywords)
  const siteName = getSiteName()
  const ogLocale = locale === 'tr' ? 'tr_TR' : locale === 'de' ? 'de_DE' : locale === 'ru' ? 'ru_RU' : 'en_US'

  return {
    title: { absolute: title },
    description,
    ...(keywords?.length ? { keywords } : {}),
    ...(tour.seo?.noIndex ? { robots: { index: false, follow: true as const } } : {}),
    alternates: {
      canonical: url,
      languages: alternateLanguageAbsoluteUrls(`/tur/${slug}`, localePaths),
    },
    openGraph: {
      title,
      description,
      url,
      type: 'website',
      locale: ogLocale,
      ...(siteName ? { siteName } : {}),
      images: image ? [{ url: image, width: 1200, height: 630, alt: ogImageAlt }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  }
}

type OtherTourRaw = {
  _id: string
  title?: string | null
  slug?: string | null
  shortDescription?: string | null
  durationLabel?: string | null
  departureLabel?: string | null
  priceFrom?: number | null
  rating?: number | null
  reviewCount?: number | null
  reviewsUrl?: string | null
  isPopular?: boolean | null
  cardDiscount?: { enabled?: boolean | null; percentage?: number | null } | null
  mainImage?: { asset?: { _ref: string }; alt?: string | null } | null
  translations?: unknown
}

/** Tur detay sayfasının altındaki "Diğer Turlarımız" bölümü için — ana sayfadaki
    popüler turlar bölümüyle aynı şekilde yerelleştirir (elle çeviri varsa o,
    yoksa anlık çeviri). */
async function mapOtherTours(raw: OtherTourRaw[], locale: SiteLocale): Promise<TourListItem[]> {
  return Promise.all(
    raw.map(async (t) => {
      const rawItem = t as unknown as Record<string, unknown>
      const merged = mergeTourForLocale(rawItem, locale) as unknown as OtherTourRaw
      const [title, shortDescription, durationLabel, departureLabel] = await Promise.all([
        tourFieldHasManualTranslation(rawItem, locale, 'title')
          ? merged.title
          : translateText(merged.title, locale),
        tourFieldHasManualTranslation(rawItem, locale, 'shortDescription')
          ? merged.shortDescription
          : translateText(merged.shortDescription, locale),
        translateText(merged.durationLabel, locale),
        translateText(merged.departureLabel, locale),
      ])
      return {
        _id: merged._id,
        title: title || merged.title || '',
        slug: merged.slug ?? null,
        shortDescription: shortDescription ?? null,
        durationLabel: durationLabel || merged.durationLabel || null,
        departureLabel: departureLabel || merged.departureLabel || null,
        priceFrom: merged.priceFrom ?? null,
        privateTour: Boolean((merged as { privateTour?: boolean | null }).privateTour),
        privateTourPriceFrom: Boolean((merged as { privateTourPriceFrom?: boolean | null }).privateTourPriceFrom),
        rating: merged.rating ?? null,
        reviewCount: merged.reviewCount ?? null,
        reviewsUrl: merged.reviewsUrl ?? null,
        isPopular: merged.isPopular ?? false,
        cardDiscount: merged.cardDiscount ?? null,
        coverImageUrl: tourCoverImageUrl(merged.mainImage?.asset ?? null),
        coverImageAlt: merged.mainImage?.alt ?? null,
      }
    })
  )
}

export default async function TourPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { slug, locale: loc } = await params
  if (!isSiteLocale(loc)) notFound()
  const locale = loc as SiteLocale
  const tourUi = getTourPageUi(locale)

  const tour = await getTour(slug, locale)

  if (!tour) {
    await redirectToLocalizedTourSlug(slug, locale)
    notFound()
  }

  let whatsappUrl: string | null = null
  try {
    const footer = await client.fetch<{ contact?: { chatValue?: string | null } | null } | null>(
      siteFooterQuery,
      {},
      { useCdn: false }
    )
    whatsappUrl = buildWhatsAppLink(footer?.contact?.chatValue ?? null)
  } catch {
    whatsappUrl = null
  }

  // Misafir yorumları (tur sonrası davetle gelen) ve Google'dan her gün güncellenen puan.
  const [guestReviews, liveRatings] = await Promise.all([getGuestReviewsForTour(tour._id, locale), getLiveRatings()])
  const liveRating = (tour._id ? liveRatings[tour._id] : undefined) ?? null
  const rating = liveRating?.rating ?? tour.rating
  const reviewCount = liveRating?.reviewCount ?? tour.reviewCount

  let otherTours: TourListItem[] = []
  try {
    const otherToursRaw = await client.fetch<OtherTourRaw[]>(
      otherToursForTourPageQuery,
      { excludeSlug: slug },
      { useCdn: false }
    )
    otherTours = (await mapOtherTours(otherToursRaw ?? [], locale)).map((t) => applyLiveRating(t, liveRatings))
  } catch {
    otherTours = []
  }

  const videoEmbedUrl = tour.tourVideo ? getVideoEmbedUrl(tour.tourVideo) : null
  const galleryHeroImages = buildGalleryHeroImages(tour, tourUi)
  const itineraryTimelineItems = buildItineraryTimelineItems(tour)
  const knowBeforeItems = getTourKnowBefore(tour._id, locale)
  // Öğle yemeği başlıktaki bilgi satırında gösterilen turlarda Öne Çıkanlar'daki
  // yemek maddesi tekrar etmesin.
  const lunchIncluded = isLunchIncludedTour(tour._id)
  const highlights = lunchIncluded
    ? tour.highlights?.filter((h) => h.icon?.trim().toLowerCase() !== 'food')
    : tour.highlights

  const reelsSlides =
    tour.reelsSection?.enabled && Array.isArray(tour.reelsSection.items)
      ? tour.reelsSection.items
          .filter((it) => typeof it?.videoUrl === 'string' && it.videoUrl.trim().length > 0)
          .map((it) => ({
            videoUrl: it.videoUrl!.trim(),
            posterUrl: it.poster?.asset
              ? urlFor(it.poster.asset).width(720).height(1280).quality(80).auto('format').url()
              : it.poster?.url?.trim() || undefined,
          }))
      : []

  const tourPath = withLocalePath(locale, `/tur/${slug}`)
  const tourUrl = absoluteUrl(tourPath)
  const rezervasyonHref = withLocalePath(locale, `/rezervasyon/${tour.slug}`)
  const jsonLdImageAsset = tour.seo?.ogImage?.asset ?? tour.mainImage?.asset
  const tourImage =
    jsonLdImageAsset != null
      ? urlFor(jsonLdImageAsset).width(1200).height(630).url()
      : undefined
  const productSchemaDescription =
    tour.seo?.metaDescription?.trim() || tour.shortDescription?.trim() || undefined
  const breadcrumbCrumbs = [
    { name: tourUi.breadcrumbHome, url: withLocalePath(locale, '/') },
    { name: tourUi.breadcrumbTours, url: withLocalePath(locale, '/turlar') },
    { name: tour.title, url: tourPath },
  ]
  // Yalnızca JSON-LD: görünür breadcrumb satırı kullanıcı isteğiyle kaldırıldı
  // (başlığın üstünde görüntüyü bozuyordu). Şema kalıyor — Google arama
  // sonucunda "cesmetekneturu.net › Turlar › ..." kırıntı yolunu bundan üretir.
  const breadcrumbSchema = buildBreadcrumbSchema(breadcrumbCrumbs)
  const faqSchema =
    tour.faqs && tour.faqs.length > 0
      ? buildFAQSchema(tour.faqs.map((f) => ({ question: f.question, answer: f.answer })))
      : null
  // Özel turda fiyat grup fiyatı (tekne seçimi varsa en ucuz tekne); aksi halde sınıfların en düşük kişi fiyatı.
  const lowestPrice =
    privateTourStartingPrice(tour) ??
    tour.ticketClasses?.flatMap((c) => c.pricesByAge ?? [])
      .map((p) => p.price)
      .filter((n): n is number => typeof n === 'number')
      .sort((a, b) => a - b)[0] ?? undefined
  const productSchema = buildTourSchema({
    name: tour.title,
    description: productSchemaDescription,
    url: tourUrl,
    image: tourImage,
    price: lowestPrice,
    priceCurrency: 'TRY',
    ratingValue: rating,
    reviewCount: reviewCount,
  })

  return (
    <div className="min-h-screen bg-white dark:bg-white">
      <JsonLd data={breadcrumbSchema} />
      {faqSchema && <JsonLd data={faqSchema} />}
      <JsonLd data={productSchema} />
      {/* Full-width tour gallery hero (edge-to-edge) */}
      {galleryHeroImages.length > 0 && (
        <div className="w-full mb-0">
          <PhotoGrid
            images={galleryHeroImages}
            tourTitle={tour.title}
            locale={locale}
            tourId={tour._id}
            tourSlug={tour.slug}
            tourDescription={tour.shortDescription}
          />
        </div>
      )}
      <div className="container mx-auto px-4 pt-6 pb-16 lg:pt-12 max-w-[1360px]">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-10">
          {/* Bölümler arası dikey ritim TEK yerden: önceden her bölüm kendi
              CSS'inde ayrı bir dış margin tutuyordu (48/72/32/64px…) ve
              üstüne buradaki mb-14/mt-14 yamaları biniyordu — altı ayrı
              sistem. Artık bölümler dış margin taşımıyor, aralık burada. */}
          <div className="flex-1 min-w-0 space-y-12 sm:space-y-16">
            {/* "#reviews" çapası + başlık TEK çocuk olarak sarılı: aksi hâlde
                space-y, sıfır yükseklikli çapanın iki yanına da margin basıp
                başlığın üstünde gereksiz boşluk açıyor. */}
            <div>
              <span id="reviews" className="block scroll-mt-24" aria-hidden />
              <TourHeader
                title={tour.title}
                ratingLabel={tour.ratingLabel}
                score={rating}
                reviewCount={reviewCount}
                reviewsUrl={tour.reviewsUrl}
                durationText={tour.quickFacts?.durationText}
                meetingLocation={tour.quickFacts?.meetingLocation}
                locale={locale}
                highDemand={!!tour.isPopular}
                lunchIncluded={lunchIncluded}
              />
              {/* Mobildeki "yoğun talep" şeridi TourHeader'ın meta satırları
                  içinde (compact varyant) — bkz. TourHeader.tsx. */}
            </div>

        <ScrollReveal>
          <HighlightsDetailsRow
            highlights={highlights}
            tourDetails={tour.tourDetails}
            quickFacts={tour.quickFacts}
            tourUi={tourUi}
          />
        </ScrollReveal>

        <ScrollReveal>
          <ReviewExcerptStrip
            reviewsSection={
              guestReviews.length > 0 || liveRating
                ? {
                    ...tour.reviewsSection,
                    enabled: tour.reviewsSection?.enabled !== false || guestReviews.length > 0,
                    ratingValue: liveRating?.rating ?? tour.reviewsSection?.ratingValue,
                    reviewCount: liveRating?.reviewCount ?? tour.reviewsSection?.reviewCount,
                    items: [
                      ...guestReviews
                        .filter((g) => g.text?.trim())
                        .map((g) => ({ name: g.displayName, description: g.text ?? '', rating: g.rating, guest: true })),
                      ...(tour.reviewsSection?.enabled === false ? [] : (tour.reviewsSection?.items ?? [])),
                    ],
                  }
                : tour.reviewsSection
            }
            locale={locale}
          />
        </ScrollReveal>

        <ScrollReveal>
          <ItineraryTimeline items={itineraryTimelineItems} sectionTitle={tourUi.itineraryTitle} locale={locale} />
        </ScrollReveal>

        {reelsSlides.length > 0 ? (
          <ScrollReveal>
            <TourReelsRail slides={reelsSlides} locale={locale} />
          </ScrollReveal>
        ) : null}

        <ScrollReveal>
          <TourDescription description={tour.description} locale={locale} />
        </ScrollReveal>

        {/* Video Section */}
        {tour.tourVideo?.enabled && (
          <ScrollReveal>
            {videoEmbedUrl && tour.tourVideo.type !== 'upload' ? (
              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-zinc-900">
                {tour.tourVideo.type === 'youtube' && (
                  <iframe
                    src={videoEmbedUrl}
                    title={tour.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full"
                  />
                )}
                {tour.tourVideo.type === 'vimeo' && (
                  <iframe
                    src={videoEmbedUrl}
                    title={tour.title}
                    allow="autoplay; fullscreen; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full"
                  />
                )}
              </div>
            ) : tour.tourVideo.type === 'upload' && tour.tourVideo.fileUrl ? (
              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-zinc-900">
                <video
                  controls
                  poster={
                    tour.tourVideo.poster?.asset
                      ? urlFor(tour.tourVideo.poster.asset)
                          .width(1280)
                          .height(720)
                          .auto('format')
                          .url()
                      : tour.tourVideo.poster?.url
                        ? tour.tourVideo.poster.url
                        : undefined
                  }
                  className="w-full h-full object-contain"
                >
                  <source src={tour.tourVideo.fileUrl} type="video/mp4" />
                  {tourUi.videoNotSupported}
                </video>
              </div>
            ) : null}
            {tour.tourVideo.caption && (
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2 text-center">
                {tour.tourVideo.caption}
              </p>
            )}
          </ScrollReveal>
        )}

        <ScrollReveal>
          <IncludedNotIncluded included={tour.included} notIncluded={tour.notIncluded} tourUi={tourUi} />
        </ScrollReveal>

        {knowBeforeItems ? (
          <ScrollReveal>
            <TourKnowBefore heading={KNOW_BEFORE_HEADING[locale]} items={knowBeforeItems} />
          </ScrollReveal>
        ) : null}

        <ScrollReveal>
          <HostBlock host={tour.host} whyYouWillLove={tour.whyYouWillLove} tourUi={tourUi} />
        </ScrollReveal>

        <ScrollReveal>
          <FAQAccordion faqs={tour.faqs} locale={locale} whatsappUrl={whatsappUrl} />
        </ScrollReveal>

        <ScrollReveal>
          <WhereSection
            data={tour.whereSection}
            headingFallback={tourUi.whereHeadingFallback}
            locale={locale}
          />
        </ScrollReveal>

        <ScrollReveal>
          <ReviewsSection
            reviewsUrl={tour.reviewsUrl}
            reviewsSection={tour.reviewsSection}
            guestReviews={guestReviews}
            liveRating={liveRating}
            tourUi={tourUi}
          />
        </ScrollReveal>

          </div>
          <TourBookingSidebar
            tour={tour as TourForBooking}
            ticketClasses={tour.ticketClasses}
            bookingCard={tour.bookingCard}
            rezervasyonHref={rezervasyonHref}
            locale={locale}
            highDemand={!!tour.isPopular}
          />
        </div>

        <ScrollReveal>
          <OtherToursSection items={otherTours} locale={locale} />
        </ScrollReveal>
      </div>
    </div>
  )
}
