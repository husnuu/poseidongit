import { applyLiveRating, getLiveRatings } from '@/lib/reviews/public'
import { client } from '@/lib/sanity'
import { tourCoverImageUrl } from '@/lib/sanityImage'
import { contactPageQuery } from '@/lib/queries'
import { PortableText } from '@portabletext/react'
import type { PortableTextBlock } from '@portabletext/react'
import ContactFormClient from '@/components/contact/ContactFormClient'
import ContactSidebar from '@/components/contact/ContactSidebar'
import type { ContactSidebarData, ContactSidebarLabels } from '@/components/contact/ContactSidebar'
import CardCarouselSection from '@/components/ui/CardCarouselSection'
import { TOUR_ARROW_LABELS } from '@/components/OtherToursSection'
import TourCard from '@/components/tours/TourCard'
import type { TourListItem } from '@/components/tours/TourCard'
import { absoluteUrl, getSiteName } from '@/lib/seo'
import { buildStandardPageLd } from '@/lib/seo/pageSchemas'
import { buildBusinessContactStructuredData } from '@/lib/seo/travelAgencyStructuredData'
import { getFooterSocialProfileUrls } from '@/lib/seo/businessProfiles'
import JsonLd from '@/components/seo/JsonLd'
import { withLocalePath } from '@/lib/i18n/paths'
import { buildPageMetadata } from '@/lib/seo/buildPageMetadata'
import { notFound } from 'next/navigation'
import type { SiteLocale } from '@/lib/i18n/config'
import { isSiteLocale } from '@/lib/i18n/config'
import { mergeContactPageLocale, mergeContactPageSeoForLocale } from '@/lib/i18n/mergeContactPageLocale'
import { mergeTourForLocale, tourFieldHasManualTranslation } from '@/lib/i18n/mergeTourForLocale'
import { translatePortableTextBlocks, translateText } from '@/lib/i18n/runtimeTranslate'
import { getContactPageUiStrings, mergeContactUiFromSanity } from '@/lib/i18n/strings/contactPage'

type ContactPageData = {
  title?: string | null
  metaTitle?: string | null
  metaDescription?: string | null
  intro?: PortableTextBlock[] | null
  form?: { submitLabel?: string; successMessage?: string } | null
  contactCards?: Array<{ type?: string; label: string; value?: string; href?: string; highlight?: boolean }> | null
  officeAddress?: string | null
  businessHours?: string | null
  email?: string | null
  phone?: string | null
  whatsapp?: string | null
  instagramUrl?: string | null
  youtubeUrl?: string | null
  youtubeLabel?: string | null
  instagramLabel?: string | null
  locationMapLink?: string | null
  showPopularTours?: boolean
  popularToursTitle?: string | null
  popularTours?: Array<{
    _id: string
    title: string
    slug?: string | null
    shortDescription?: string | null
    durationLabel?: string | null
    departureLabel?: string | null
    priceFrom?: number | null
    rating?: number | null
    reviewCount?: number | null
    reviewsUrl?: string | null
    isPopular?: boolean | null
    cardDiscount?: TourListItem['cardDiscount']
    quickFacts?: { durationText?: string | null; meetingLocation?: string | null } | null
    mainImage?: {
      asset?: { _ref?: string }
      url?: string
      metadata?: { lqip?: string; dimensions?: { width: number; height: number } }
      alt?: string | null
    } | null
    translations?: unknown
  }> | null
  pageTranslations?: { en?: Record<string, unknown>; de?: Record<string, unknown> }
  ui?: Record<string, unknown> | null
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: loc } = await params
  const locale: SiteLocale = isSiteLocale(loc) ? loc : 'tr'
  const siteName = getSiteName()
  const baseUi = getContactPageUiStrings(locale)
  try {
    const raw = await client.fetch<ContactPageData | null>(contactPageQuery, {}, { useCdn: false })
    const seo = mergeContactPageSeoForLocale(
      raw?.metaTitle,
      raw?.metaDescription,
      raw?.pageTranslations,
      locale,
    )
    const rawTitle = seo.metaTitle?.trim() || baseUi.defaultTitle
    const title = rawTitle.includes('|') ? rawTitle : siteName ? `${rawTitle} | ${siteName}` : rawTitle
    const description = seo.metaDescription?.trim() || baseUi.defaultMetaDescription
    return buildPageMetadata({ locale, path: '/contact', title, description })
  } catch {
    const title = siteName ? `${baseUi.defaultTitle} | ${siteName}` : baseUi.defaultTitle
    return buildPageMetadata({ locale, path: '/contact', title, description: baseUi.defaultMetaDescription })
  }
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: loc } = await params
  if (!isSiteLocale(loc)) notFound()
  const locale = loc as SiteLocale

  let data: ContactPageData | null = null
  let trData: ContactPageData | null = null
  try {
    trData = await client.fetch<ContactPageData | null>(contactPageQuery, {}, { useCdn: false })
    data = mergeContactPageLocale(trData as unknown as Record<string, unknown>, locale) as ContactPageData | null
  } catch {
    data = null
  }
  const trTitle = trData?.title?.trim() || null

  /** O dilde çeviri girilmemiş: birleştirmeden sonra alan hâlâ Türkçe orijinalin kendisi. */
  const untranslated = (merged: unknown, tr: unknown) => locale !== 'tr' && merged != null && merged === tr

  const ui = mergeContactUiFromSanity(getContactPageUiStrings(locale), data?.ui)

  const localeUpper = locale === 'tr' ? 'tr-TR' : locale === 'de' ? 'de-DE' : 'en-US'
  const toHeadingUpper = (s: string) => s.trim().toLocaleUpperCase(localeUpper)

  // O dilde çeviri girilmemişse Türkçe başlık yerine dilin kendi "İletişim" karşılığı.
  const mergedTitle = data?.title?.trim() || ''
  const title =
    !mergedTitle || (locale !== 'tr' && mergedTitle === trTitle) ? ui.defaultTitle : mergedTitle
  const pageUrl = absoluteUrl(withLocalePath(locale, '/contact'))
  const pageLd = buildStandardPageLd({
    type: 'ContactPage',
    locale,
    url: pageUrl,
    homeUrl: withLocalePath(locale, '/'),
    name: title,
    description: ui.defaultMetaDescription,
  })
  // Giriş metninin o dilde elle çevirisi yoksa (RU için hiç yok) anlık çevrilir.
  const intro =
    (untranslated(data?.intro, trData?.intro)
      ? await translatePortableTextBlocks(data?.intro, locale)
      : data?.intro) ?? []
  const form = data?.form ?? {}
  const showPopularTours = data?.showPopularTours ?? false
  const popularToursTitle =
    data?.popularToursTitle && !untranslated(data.popularToursTitle, trData?.popularToursTitle)
      ? data.popularToursTitle
      : ui.defaultPopularToursTitle
  const popularTours = data?.popularTours ?? []
  // Ana sayfadaki popüler tur kartlarıyla aynı kural: elle çevirisi olmayan
  // alanlar anlık çevrilir (aynı metin → aynı çeviri önbelleği).
  const liveRatings = await getLiveRatings()
  const popularTourItems = await Promise.all(
    popularTours.map(async (tour): Promise<TourListItem> => {
      const rawTour = tour as unknown as Record<string, unknown>
      const merged = mergeTourForLocale(rawTour, locale) as unknown as typeof tour
      const qf = merged.quickFacts
      const durationRaw = qf?.durationText?.trim() || merged.durationLabel
      const departureRaw = qf?.meetingLocation?.trim() || merged.departureLabel
      const [title, shortDescription, durationLabel, departureLabel] = await Promise.all([
        tourFieldHasManualTranslation(rawTour, locale, 'title') ? merged.title : translateText(merged.title, locale),
        tourFieldHasManualTranslation(rawTour, locale, 'shortDescription')
          ? merged.shortDescription
          : translateText(merged.shortDescription, locale),
        untranslated(durationRaw, tour.durationLabel) ? translateText(durationRaw, locale) : durationRaw,
        untranslated(departureRaw, tour.departureLabel) ? translateText(departureRaw, locale) : departureRaw,
      ])
      return {
        _id: merged._id,
        title: title || merged.title || null,
        slug: merged.slug ?? null,
        shortDescription: shortDescription || merged.shortDescription || null,
        durationLabel: durationLabel || durationRaw || null,
        departureLabel: departureLabel || departureRaw || null,
        priceFrom: merged.priceFrom ?? null,
        privateTour: Boolean((merged as { privateTour?: boolean | null }).privateTour),
        privateTourPriceFrom: Boolean((merged as { privateTourPriceFrom?: boolean | null }).privateTourPriceFrom),
        rating: merged.rating ?? null,
        reviewCount: merged.reviewCount ?? null,
        reviewsUrl: merged.reviewsUrl ?? null,
        isPopular: merged.isPopular ?? false,
        cardDiscount: merged.cardDiscount ?? null,
        coverImageUrl:
          tourCoverImageUrl(merged.mainImage?.asset ?? null) ?? merged.mainImage?.url ?? null,
        coverImageAlt: merged.mainImage?.alt ?? null,
      }
    }),
  )
  const tourCards = showPopularTours ? popularTourItems.map((t) => applyLiveRating(t, liveRatings)) : []

  // schemaTypes/contactPage.ts'deki submitLabel/successMessage alanlarının hiç
  // değiştirilmemiş İngilizce varsayılanları ("SEND MESSAGE", "Success!") —
  // Sanity'de bu alanlar boş değil, olduğu gibi bu placeholder metni tutuyor,
  // bu yüzden Türkçe sayfada da İngilizce çıkıyordu. Editör gerçekten özel bir
  // metin girerse ona saygı gösterilir; ama o dilde çevirisi yoksa Türkçe metin
  // yerine dilin kendi varsayılanı kullanılır.
  const PLACEHOLDER_SUBMIT_LABEL = 'SEND MESSAGE'
  const PLACEHOLDER_SUCCESS_MESSAGE = 'Success!'
  const trForm = trData?.form ?? {}
  const formProps = {
    ...ui,
    locale,
    submitLabel:
      form.submitLabel &&
      form.submitLabel.trim() !== PLACEHOLDER_SUBMIT_LABEL &&
      !untranslated(form.submitLabel, trForm.submitLabel)
        ? form.submitLabel
        : ui.defaultSubmitLabel,
    successMessage:
      form.successMessage &&
      form.successMessage.trim() !== PLACEHOLDER_SUCCESS_MESSAGE &&
      !untranslated(form.successMessage, trForm.successMessage)
        ? form.successMessage
        : ui.defaultSuccessMessage,
  }

  const sidebarLabels: ContactSidebarLabels = {
    sidebarAria: ui.sidebarAria,
    rowEmail: ui.rowEmail,
    rowHours: ui.rowHours,
    rowAddress: ui.rowAddress,
    rowPhone: ui.rowPhone,
    rowWhatsapp: ui.rowWhatsapp,
    rowFriends: ui.rowFriends,
    rowInspired: ui.rowInspired,
    ariaEmailSend: ui.ariaEmailSend,
    ariaOpenMaps: ui.ariaOpenMaps,
    ariaCall: ui.ariaCall,
    ariaWhatsapp: ui.ariaWhatsapp,
    ariaYoutube: ui.ariaYoutube,
    ariaInstagram: ui.ariaInstagram,
    instagramFallbackLabel: ui.instagramFallbackLabel,
    youtubeFallbackLabel: ui.youtubeFallbackLabel,
  }
  const sidebarData: ContactSidebarData = {
    email: data?.email ?? null,
    businessHours: data?.businessHours ?? null,
    address: data?.officeAddress ?? null,
    phone: data?.phone ?? null,
    whatsapp: data?.whatsapp ?? null,
    youtubeUrl: data?.youtubeUrl ?? null,
    youtubeLabel: data?.youtubeLabel ?? null,
    instagramUrl: data?.instagramUrl ?? null,
    instagramLabel: data?.instagramLabel ?? null,
    locationMapLink: data?.locationMapLink ?? null,
  }

  const socialProfiles = await getFooterSocialProfileUrls()

  return (
    <div className="min-h-screen overflow-hidden bg-white">
      {pageLd.map((d, i) => (
        <JsonLd key={i} data={d} />
      ))}
      <JsonLd data={buildBusinessContactStructuredData({ sameAs: socialProfiles })} />

      <div className="container mx-auto max-w-[1360px] px-4 pb-14 md:pb-20">
        <header className="pb-10 pt-12 text-center md:pb-[72px] md:pt-16">
          <h1 className="pageSectionHeading">{toHeadingUpper(title || ui.defaultTitle)}</h1>
          {intro.length > 0 && (
            <div className="pageSectionLead mx-auto max-w-3xl">
              <PortableText value={intro} />
            </div>
          )}
        </header>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,62fr)_minmax(0,31fr)] lg:gap-[7%]">
          <section className="min-w-0" aria-label={ui.formSectionAria}>
            <ContactFormClient {...formProps} />
          </section>
          <ContactSidebar labels={sidebarLabels} data={sidebarData} />
        </div>

        {tourCards.length > 0 && (
          <div className="mt-8 md:mt-6">
            <CardCarouselSection
              headingId="popular-tours-heading"
              heading={popularToursTitle}
              prevLabel={TOUR_ARROW_LABELS[locale].prev}
              nextLabel={TOUR_ARROW_LABELS[locale].next}
              largeHeading
            >
              {tourCards.map((tour) => (
                <TourCard key={tour._id} tour={tour} locale={locale} />
              ))}
            </CardCarouselSection>
          </div>
        )}
      </div>
    </div>
  )
}
