import { client, urlFor } from '@/lib/sanity'
import { covesPageQuery, covesListQuery } from '@/lib/queries'
import CovesHero from '@/components/coves/CovesHero'
import CovesMosaic from '@/components/coves/CovesMosaic'
import PhotoCta from '@/components/ui/PhotoCta'
import { toTitleCase } from '@/lib/i18n/titleCase'
import { POSEIDON_BOAT_NAME } from '@/lib/poseidonBoat'
import { withLocalePath } from '@/lib/i18n/paths'
import { buildItemListSchema, getSiteName } from '@/lib/seo'
import JsonLd from '@/components/seo/JsonLd'
import { buildPageMetadata } from '@/lib/seo/buildPageMetadata'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { SiteLocale } from '@/lib/i18n/config'
import { isSiteLocale } from '@/lib/i18n/config'
import { coveFieldHasManualTranslation, coveSlugForLocale, mergeCoveForLocale } from '@/lib/i18n/mergeCoveForLocale'
import { mergeCovesPageLocale, mergeCovesPageSeoForLocale } from '@/lib/i18n/mergeCovesPageLocale'
import { getCovesPageUiStrings } from '@/lib/i18n/strings/covesPage'
import { ensureLocalized } from '@/lib/i18n/ensureLocalized'
import { translateText } from '@/lib/i18n/runtimeTranslate'
import { LISTING_HEADINGS } from '@/lib/i18n/strings/listingHeadings'
import StandardPageLd from '@/components/seo/StandardPageLd'

type CoveItem = {
  _id: string
  title: string | null
  slug: string | null
  description: string | null
  image?: { asset?: { _ref?: string }; alt?: string | null } | null
  order?: number | null
  locationTag?: string | null
  translations?: unknown
}

type CovesPageData = {
  title?: string | null
  description?: string | null
  metaTitle?: string | null
  metaDescription?: string | null
  emptyListMessage?: string | null
  items?: CoveItem[] | null
  pageTranslations?: { en?: Record<string, unknown>; de?: Record<string, unknown> }
}

const opts = { useCdn: false as const }

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale: loc } = await params
  const locale: SiteLocale = isSiteLocale(loc) ? loc : 'tr'
  const ui = getCovesPageUiStrings(locale)

  try {
    const data = await client.fetch<CovesPageData | null>(covesPageQuery, {}, opts)
    const merged = mergeCovesPageLocale(data as unknown as Record<string, unknown>, locale) as CovesPageData | null
    const seo = mergeCovesPageSeoForLocale(
      data?.metaTitle,
      data?.metaDescription,
      data?.pageTranslations,
      locale,
    )
    const trTitle = data?.metaTitle?.trim() || data?.title?.trim()
    const trDesc = data?.metaDescription?.trim() || data?.description?.trim()
    const titleBase = await ensureLocalized(
      seo.metaTitle?.trim() || merged?.title?.trim() || data?.title?.trim() || ui.metaTitleFallback,
      trTitle,
      locale,
      ui.metaTitleFallback,
    )
    const description = (
      await ensureLocalized(
        seo.metaDescription?.trim() ||
          merged?.description?.trim() ||
          data?.description?.trim() ||
          ui.metaDescriptionFallback,
        trDesc,
        locale,
      )
    ).slice(0, 160)
    return buildPageMetadata({ locale, path: '/koylar', title: titleBase, description })
  } catch {
    return buildPageMetadata({ locale, path: '/koylar', title: ui.metaTitleFallback, description: ui.metaDescriptionFallback })
  }
}

function sortCoves(coves: CoveItem[]): CoveItem[] {
  return [...coves].sort((a, b) => {
    const oA = a.order ?? 999
    const oB = b.order ?? 999
    if (oA !== oB) return oA - oB
    return (a.title ?? '').localeCompare(b.title ?? '')
  })
}

export default async function KoylarPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: loc } = await params
  if (!isSiteLocale(loc)) notFound()
  const locale = loc as SiteLocale
  const ui = getCovesPageUiStrings(locale)

  let pageTr: CovesPageData | null = null
  let pageRaw: CovesPageData | null = null
  let allCoves: CoveItem[] = []
  try {
    const [page, coves] = await Promise.all([
      client.fetch<CovesPageData | null>(covesPageQuery, {}, opts),
      client.fetch<CoveItem[]>(covesListQuery, {}, opts),
    ])
    pageTr = page
    pageRaw = mergeCovesPageLocale(page as unknown as Record<string, unknown>, locale) as CovesPageData | null
    allCoves = Array.isArray(coves) ? coves.filter((i): i is CoveItem => i != null) : []
  } catch {
    pageRaw = null
    allCoves = []
  }

  const pageData = pageRaw
  const [title, descriptionLocalized] = await Promise.all([
    ensureLocalized(pageData?.title?.trim() || ui.pageTitleFallback, pageTr?.title, locale, ui.pageTitleFallback),
    ensureLocalized(pageData?.description, pageTr?.description, locale),
  ])
  const description = descriptionLocalized || null
  const pageItems = Array.isArray(pageData?.items) ? pageData.items.filter((i): i is CoveItem => i != null) : []
  const source = pageItems.length > 0 ? pageItems : allCoves
  // Elle çeviri girilmemiş alanlar koy detay sayfasındaki gibi anlık çevrilir
  // (aynı metin → aynı çeviri önbelleği); yoksa /de ve /ru kartları Türkçe kalıyordu.
  const items = await Promise.all(
    sortCoves(source).map(async (c) => {
      const raw = c as unknown as Record<string, unknown>
      const merged = mergeCoveForLocale(raw, locale) as unknown as CoveItem
      const slug = coveSlugForLocale(raw, locale) ?? null
      if (locale === 'tr') return { ...merged, slug }
      const manual = (f: string) => coveFieldHasManualTranslation(raw, locale, f)
      const [title, description, locationTag] = await Promise.all([
        manual('title') ? merged.title : translateText(merged.title, locale),
        manual('description') ? merged.description : translateText(merged.description, locale),
        manual('locationTag') ? merged.locationTag : translateText(merged.locationTag, locale),
      ])
      return {
        ...merged,
        slug,
        title: title || merged.title,
        description: description || merged.description,
        locationTag: locationTag || merged.locationTag,
      }
    }),
  )

  const emptyMsg = pageData?.emptyListMessage?.trim() || ui.emptyList
  const toursHref = withLocalePath(locale, '/turlar')
  const numberLocale =
    locale === 'tr' ? 'tr-TR' : locale === 'de' ? 'de-DE' : locale === 'ru' ? 'ru-RU' : 'en-US'

  return (
    <div className="min-h-screen bg-white">
      <StandardPageLd type="CollectionPage" locale={locale} path="/koylar" name={title} description={description ?? undefined} />
      {items.length > 0 && (
        <JsonLd
          data={buildItemListSchema(
            items
              .filter((c) => c.slug)
              .map((c) => ({
                name: c.title ?? ui.defaultCoveTitle,
                url: withLocalePath(locale, `/koylar/${c.slug}`),
                image: c.image?.asset ? urlFor(c.image.asset).width(900).height(675).url() : undefined,
              })),
          )}
        />
      )}
      <div className="mx-auto max-w-[1200px] px-4 py-14 sm:py-16 md:py-20">
        <CovesHero
          title={title}
          description={description}
          numberLocale={numberLocale}
        />

        <h2 className="sr-only">{LISTING_HEADINGS.coves[locale]}</h2>
        <CovesMosaic
          items={items.filter((cove) => cove.slug).map((cove) => {
            const resolvedTitle = toTitleCase(cove.title ?? ui.defaultCoveTitle, numberLocale)
            return {
              id: cove._id,
              title: resolvedTitle,
              description: cove.description,
              imageUrl: cove.image?.asset
                ? urlFor(cove.image.asset).width(1400).height(900).auto('format').url()
                : null,
              alt: cove.image?.alt,
              locationTag: cove.locationTag,
              href: withLocalePath(locale, `/koylar/${cove.slug}`),
              ariaLabel: ui.cardAriaLabel(resolvedTitle),
            }
          })}
          noImageLabel={ui.noImage}
          detailHint={ui.exploreLabel}
        />

        {items.length === 0 && (
          <p className="mt-10 text-center text-zinc-500" style={{ fontFamily: 'var(--font-family)' }}>
            {emptyMsg}
          </p>
        )}

        {items.length > 0 && (
          <div className="mt-14 md:mt-20">
            <PhotoCta
              heading={ui.ctaTitle}
              body={ui.ctaLead}
              photoAlt={POSEIDON_BOAT_NAME}
              primary={{ href: toursHref, label: ui.toursCta }}
              secondary={{ href: withLocalePath(locale, '/iletisim'), label: ui.contactCta }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
