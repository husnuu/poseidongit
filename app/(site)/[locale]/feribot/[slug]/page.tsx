import { notFound } from 'next/navigation'
import type { PortableTextBlock } from '@portabletext/react'
import { client } from '@/lib/sanity'
import { ferryRouteQuery, siteSettingsWhatsappQuery } from '@/lib/queries'
import { tourGalleryHeroImageUrl } from '@/lib/sanityImage'
import PhotoGrid from '@/components/PhotoGrid'
import type { PhotoGridImage } from '@/components/PhotoGrid'
import FAQAccordion from '@/components/FAQAccordion'
import FerryBookingSidebar from '@/components/ferry/FerryBookingSidebar'
import { buildWhatsAppHref } from '@/lib/buildWhatsAppHref'
import { buildPageMetadata } from '@/lib/seo/buildPageMetadata'
import type { SiteLocale } from '@/lib/i18n/config'
import { isSiteLocale } from '@/lib/i18n/config'
import { getFerryPageUiStrings } from '@/lib/i18n/strings/ferryPage'
import { mergeFerryRouteLocale } from '@/lib/i18n/mergeFerryRouteLocale'
import StandardPageLd from '@/components/seo/StandardPageLd'
import FerryVesselFares from '@/components/ferry/FerryVesselFares'
import FerryIslandGuide from '@/components/ferry/FerryIslandGuide'
import FerryHeader from '@/components/ferry/FerryHeader'
import FerryPreInfo from '@/components/ferry/FerryPreInfo'
import FerryRouteCard from '@/components/ferry/FerryRouteCard'
import IncludedNotIncluded from '@/components/IncludedNotIncluded'
import TourDescriptionExpandable from '@/components/TourDescriptionExpandable'
import CardCarouselSection from '@/components/ui/CardCarouselSection'
import ScrollReveal from '@/components/ui/ScrollReveal'
import contentStyles from '@/components/ferry/FerryContent.module.css'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import { getFerryRouteList } from '@/lib/ferry/listFerryRoutes'
import { cheapestVessel, vesselAgeTiers } from '@/components/ferry/ferryTypes'
import { getTuryolRoute, TURYOL_FARES_PERIOD, TURYOL_ROUTES, type TuryolRoute } from '@/lib/ferry/turyolRoutes'
import { getIslandGuide, ISLAND_PHOTOS, type IslandPhotoKey } from '@/lib/ferry/islandGuides'
import { applyCatalogTexts } from '@/lib/ferry/catalogTexts'

type SanityImageish = {
  asset?: { _ref?: string }
  url?: string
  metadata?: { lqip?: string; dimensions?: { width: number; height: number } }
  alt?: string | null
}

type FerryRouteData = {
  _id: string
  title: string
  slug: string
  isActive?: boolean | null
  seo?: { metaTitle?: string | null; metaDescription?: string | null } | null
  mainImage?: SanityImageish | null
  gallery?: SanityImageish[] | null
  durationLabel?: string | null
  routeLabel?: string | null
  departurePort?: string | null
  arrivalPort?: string | null
  currency?: string | null
  ageTiers?: Array<{
    key: string
    label: string
    minAge?: number | null
    maxAge?: number | null
    roundTripPrice: number
    oneWayDeparturePrice: number
    oneWayReturnPrice: number
  }> | null
  cashNote?: string | null
  extraFees?: Array<{ label?: string | null; amount?: string | null }> | null
  bookingBullets?: string[] | null
  ctaButtonLabel?: string | null
  whatsappMessage?: string | null
  aboutTitle?: string | null
  aboutBody?: PortableTextBlock[] | null
  video?: {
    enabled?: boolean | null
    type?: 'youtube' | 'vimeo' | null
    youtubeUrl?: string | null
    vimeoUrl?: string | null
    caption?: string | null
  } | null
  knowBeforeYouGoTitle?: string | null
  knowBeforeYouGo?: Array<{ title?: string | null; body?: string | null }> | null
  included?: string[] | null
  notIncluded?: string[] | null
  faqs?: Array<{ question: string; answer: string }> | null
  translations?: unknown
  /** Sanity belgesi olmayan Turyol hatlarında galerideki ada fotoğrafları (kaynak satırı için). */
  catalogImages?: IslandPhotoKey[] | null
}

function getVideoEmbedUrl(video: FerryRouteData['video']): string | null {
  if (!video?.enabled || !video.type) return null
  if (video.type === 'youtube' && video.youtubeUrl) {
    const id = video.youtubeUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/)?.[1]
    return id ? `https://www.youtube.com/embed/${id}` : null
  }
  if (video.type === 'vimeo' && video.vimeoUrl) {
    const id = video.vimeoUrl.match(/(?:vimeo\.com\/)(\d+)/)?.[1]
    return id ? `https://player.vimeo.com/video/${id}` : null
  }
  return null
}

function buildGalleryImages(
  data: FerryRouteData,
  ui: ReturnType<typeof getFerryPageUiStrings>,
): PhotoGridImage[] {
  const main = data.mainImage?.asset || data.mainImage?.url ? [data.mainImage] : []
  const gallery = data.gallery ?? []
  const all = [...main, ...gallery].filter((img): img is SanityImageish => Boolean(img?.asset || img?.url))
  return all
    .map((img, i) => ({
      src: (img.asset ? tourGalleryHeroImageUrl(img.asset) : null) ?? img.url ?? '',
      blurDataURL: img.metadata?.lqip ?? null,
      alt: img.alt?.trim() || ui.galleryImageAlt(data.title, i),
    }))
    .filter((row) => row.src.length > 0)
}

function textBlock(text: string, i: number): PortableTextBlock {
  return {
    _type: 'block',
    _key: `p${i}`,
    style: 'normal',
    markDefs: [],
    children: [{ _type: 'span', _key: `s${i}`, text, marks: [] }],
  }
}

/** Sanity'de belgesi olmayan Turyol hatları (lib/ferry/turyolRoutes.ts) için sayfa verisi. */
function ferryRouteFromCatalog(route: TuryolRoute, locale: SiteLocale): FerryRouteData | null {
  if (!route.page) return null
  const t = route.page.texts[locale] ?? route.page.texts.tr
  const [main, ...rest] = route.page.images.map((key) => ({
    url: ISLAND_PHOTOS[key].src,
    alt: ISLAND_PHOTOS[key].caption[locale],
  }))
  return {
    _id: `ferry-${route.slug}`,
    title: t.title,
    slug: route.slug,
    isActive: true,
    seo: { metaDescription: t.metaDescription },
    mainImage: main ?? null,
    gallery: rest,
    durationLabel: t.durationLabel,
    routeLabel: t.routeLabel,
    departurePort: t.departurePort,
    arrivalPort: t.arrivalPort,
    currency: '€',
    bookingBullets: t.bookingBullets,
    aboutBody: t.about.map(textBlock),
    knowBeforeYouGo: t.knowBefore,
    included: t.included,
    notIncluded: t.notIncluded,
    faqs: t.faqs,
    catalogImages: route.page.images,
  }
}

async function getFerryRoute(slug: string, locale: SiteLocale): Promise<FerryRouteData | null> {
  let raw: FerryRouteData | null = null
  try {
    raw = await client.fetch<FerryRouteData | null>(ferryRouteQuery, { slug }, { useCdn: false })
  } catch {
    raw = null
  }
  if (raw) {
    const rawRecord = raw as unknown as Record<string, unknown>
    const merged = mergeFerryRouteLocale(rawRecord, locale) as unknown as FerryRouteData
    // Belge yalnızca Türkçeyse diğer dillerde kodda yazılı çeviriler (Studio çevirisi öncelikli).
    // Başlık alanları boş bırakılınca sayfa dilin varsayılan başlığını gösterir.
    return applyCatalogTexts(merged, rawRecord, slug, locale, {
      title: (t) => t.title,
      seo: (t) => ({ ...(merged.seo ?? {}), metaTitle: null, metaDescription: t.metaDescription }),
      durationLabel: (t) => t.durationLabel,
      routeLabel: (t) => t.routeLabel,
      departurePort: (t) => t.departurePort,
      arrivalPort: (t) => t.arrivalPort,
      bookingBullets: (t) => t.bookingBullets,
      ctaButtonLabel: () => null,
      aboutTitle: () => null,
      aboutBody: (t) => t.about.map(textBlock),
      knowBeforeYouGoTitle: () => null,
      knowBeforeYouGo: (t) => t.knowBefore,
      included: (t) => t.included,
      notIncluded: (t) => t.notIncluded,
      faqs: (t) => t.faqs,
    })
  }
  const catalog = getTuryolRoute(slug)
  return catalog ? ferryRouteFromCatalog(catalog, locale) : null
}

/** Feribot hattı sayfaları build'de önceden üretilir (iç rota her dilde Türkçe slug). */
export async function generateStaticParams() {
  const slugs = await client
    .fetch<string[]>(`*[_type == "ferryRoute" && isActive != false && defined(slug.current)].slug.current`)
    .catch(() => [] as string[])
  const catalogSlugs = TURYOL_ROUTES.filter((r) => r.page).map((r) => r.slug)
  return Array.from(new Set([...slugs, ...catalogSlugs])).map((slug) => ({ slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale: loc, slug } = await params
  const locale: SiteLocale = isSiteLocale(loc) ? loc : 'tr'
  const ui = getFerryPageUiStrings(locale)
  const data = await getFerryRoute(slug, locale)
  const title = data?.seo?.metaTitle?.trim() || data?.title || ui.defaultTitle
  // Sanity'deki açıklama çok kısaysa (ör. 26 karakter) dilin genel feribot metni.
  const seoDescription = data?.seo?.metaDescription?.trim() ?? ''
  const description = seoDescription.length >= 70 ? seoDescription : ui.defaultMetaDescription
  const image = data?.mainImage?.asset
    ? tourGalleryHeroImageUrl(data.mainImage.asset)
    : data?.mainImage?.url
  return buildPageMetadata({
    locale,
    path: `/feribot/${slug}`,
    title,
    description,
    image: image ?? undefined,
    imageAlt: data?.mainImage?.alt ?? data?.title ?? undefined,
  })
}

export default async function FerryRoutePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale: loc, slug } = await params
  if (!isSiteLocale(loc)) notFound()
  const locale = loc as SiteLocale
  const ui = getFerryPageUiStrings(locale)

  const data = await getFerryRoute(slug, locale)
  if (!data || data.isActive === false) notFound()

  const galleryImages = buildGalleryImages(data, ui)
  const videoEmbedUrl = getVideoEmbedUrl(data.video)

  let whatsappNumber: string | null = null
  try {
    const s = await client.fetch<{ whatsapp?: string | null } | null>(
      siteSettingsWhatsappQuery,
      {},
      { useCdn: false },
    )
    whatsappNumber = s?.whatsapp ?? null
  } catch {
    whatsappNumber = null
  }
  const baseWaHref = buildWhatsAppHref(whatsappNumber)
  const waMessage =
    data.whatsappMessage?.trim() ||
    (locale === 'tr'
      ? `Merhaba, ${data.title} hakkında bilgi almak istiyorum.`
      : locale === 'de'
        ? `Hallo, ich möchte Informationen zu ${data.title}.`
        : locale === 'ru'
          ? `Здравствуйте, я хотел(а) бы узнать подробнее: ${data.title}.`
          : `Hi, I'd like some information about ${data.title}.`)
  const ctaHref = baseWaHref ? `${baseWaHref}?text=${encodeURIComponent(waMessage)}` : '#'

  const ctaLabel = data.ctaButtonLabel?.trim() || ui.defaultCtaLabel
  const aboutTitle = data.aboutTitle?.trim() || ui.defaultAboutTitle
  const knowBeforeYouGoTitle = data.knowBeforeYouGoTitle?.trim() || ui.defaultKnowBeforeYouGoTitle
  // Turyol hatlarında fiyatlar teknelere göre (€) — Sanity'deki yaş grubu fiyatları yerine.
  const turyol = getTuryolRoute(slug)
  const vessels = turyol?.vessels ?? []
  const fromVessel = cheapestVessel(vessels)
  const ageTiers = fromVessel ? vesselAgeTiers(fromVessel, locale) : data.ageTiers ?? []
  const currency = fromVessel ? '€' : data.currency?.trim() || '€'
  const islandGuide = turyol ? getIslandGuide(turyol.island, locale) : null
  const islandCreditPhotos: IslandPhotoKey[] = [
    ...(data.catalogImages ?? []),
    ...(islandGuide?.mustSee.flatMap((item) => (item.photo ? [item.photo] : [])) ?? []),
  ]
  const departurePort = data.departurePort?.trim() || data.routeLabel?.split('↔')[0]?.trim() || ''
  const arrivalPort = data.arrivalPort?.trim() || data.routeLabel?.split('↔')[1]?.trim() || ''
  const importantNotes = (data.knowBeforeYouGo ?? [])
    .map((item) => item.body?.trim())
    .filter((t): t is string => !!t)

  const otherRoutes = (await getFerryRouteList(locale)).filter((r) => r.slug && r.slug !== slug)

  return (
    <div className="min-h-screen bg-white">
      <StandardPageLd
        type="WebPage"
        locale={locale}
        path={`/feribot/${slug}`}
        name={data.title}
        crumbs={[{ name: ui.listMetaTitle, path: '/feribot' }]}
      />
      {galleryImages.length > 0 && (
        <div className="w-full mb-0">
          <PhotoGrid images={galleryImages} tourTitle={data.title} locale={locale} />
        </div>
      )}

      {/* Tur detay sayfasıyla aynı düzen ve aralıklar (bkz. tur/[slug]/page.tsx). */}
      <div className="detailPage container mx-auto px-[var(--page-gutter)] pt-6 pb-16 lg:pt-12 max-w-[1360px]">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-10">
          <div className="flex-1 min-w-0 space-y-[var(--detail-section-gap)] sm:space-y-16">
            <FerryHeader
              title={data.title}
              durationLabel={data.durationLabel}
              routeLabel={data.routeLabel}
              vesselNames={vessels.map((v) => v.name)}
              locale={locale}
            />

            {vessels.length > 0 && (
              <ScrollReveal>
                <FerryVesselFares vessels={vessels} period={TURYOL_FARES_PERIOD} locale={locale} />
              </ScrollReveal>
            )}

            {Array.isArray(data.aboutBody) && data.aboutBody.length > 0 && (
              <ScrollReveal>
                <TourDescriptionExpandable
                  description={data.aboutBody}
                  locale={locale}
                  heading={aboutTitle}
                  showMoreLabel={ui.aboutShowMore}
                />
              </ScrollReveal>
            )}

            {islandGuide && (
              <ScrollReveal>
                <FerryIslandGuide guide={islandGuide} creditPhotos={islandCreditPhotos} locale={locale} />
              </ScrollReveal>
            )}

            {videoEmbedUrl && (
              <section>
                <div className={contentStyles.video}>
                  <iframe
                    src={videoEmbedUrl}
                    title={data.video?.caption || data.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                  />
                </div>
                {data.video?.caption && <p className={contentStyles.note}>{data.video.caption}</p>}
              </section>
            )}

            {(data.included?.length || data.notIncluded?.length) ? (
              <ScrollReveal>
                <IncludedNotIncluded
                  included={data.included ?? undefined}
                  notIncluded={data.notIncluded ?? undefined}
                  tourUi={getTourPageUi(locale)}
                />
              </ScrollReveal>
            ) : null}

            {data.knowBeforeYouGo?.length ? (
              <ScrollReveal>
                <FerryPreInfo heading={knowBeforeYouGoTitle} items={data.knowBeforeYouGo} />
              </ScrollReveal>
            ) : null}

            {Array.isArray(data.faqs) && data.faqs.length > 0 && (
              <ScrollReveal>
                <FAQAccordion faqs={data.faqs} locale={locale} title={ui.faqTitle} whatsappUrl={ctaHref} variant="tour" />
              </ScrollReveal>
            )}
          </div>

          <FerryBookingSidebar
            title={ui.bookingCardTitle}
            ferryTitle={data.title}
            ageTiers={ageTiers}
            vessels={vessels}
            currency={currency}
            numberLocale={ui.numberLocale}
            departurePort={departurePort}
            arrivalPort={arrivalPort}
            cashNote={data.cashNote}
            extraFees={data.extraFees}
            bulletItems={data.bookingBullets}
            importantNotes={importantNotes}
            notesTitle={knowBeforeYouGoTitle}
            ctaLabel={ctaLabel}
            waBaseHref={baseWaHref}
            locale={locale}
          />
        </div>

        {otherRoutes.length > 0 && (
          <ScrollReveal className="mt-8 sm:mt-4">
            <CardCarouselSection
              headingId="other-ferries-heading"
              heading={ui.otherRoutesTitle}
              prevLabel={ui.otherRoutesPrev}
              nextLabel={ui.otherRoutesNext}
            >
              {otherRoutes.map((route) => (
                <FerryRouteCard key={route._id} route={route} locale={locale} />
              ))}
            </CardCarouselSection>
          </ScrollReveal>
        )}
      </div>
    </div>
  )
}
