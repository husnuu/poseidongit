import { client, urlFor } from '@/lib/sanity'
import { aboutPageMetaQuery, aboutPageQuery } from '@/lib/queries'
import { Anchor, BadgeCheck, CalendarCheck2, CloudSun, Ship } from 'lucide-react'
import { PortableText } from '@portabletext/react'
import type { PortableTextBlock } from '@portabletext/react'
import Image from 'next/image'
import Link from 'next/link'
import { withLocalePath } from '@/lib/i18n/paths'
import { getSiteName } from '@/lib/seo'
import { buildPageMetadata } from '@/lib/seo/buildPageMetadata'
import { buildStandardPageLd } from '@/lib/seo/pageSchemas'
import JsonLd from '@/components/seo/JsonLd'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { SiteLocale } from '@/lib/i18n/config'
import { isSiteLocale } from '@/lib/i18n/config'
import {
  aboutBoatFieldHasManualTranslation,
  aboutFieldHasManualTranslation,
  mergeAboutPageLocale,
  mergeAboutPageSeoForLocale,
} from '@/lib/i18n/mergeAboutPageLocale'
import { getAboutPageUiStrings, ABOUT_TIMELINE_HEADING } from '@/lib/i18n/strings/aboutPage'
import { translatePortableTextBlocks, translateText } from '@/lib/i18n/runtimeTranslate'
import ScrollReveal from '@/components/ui/ScrollReveal'
import PhotoCta from '@/components/ui/PhotoCta'
import { POSEIDON_BOAT_NAME } from '@/lib/poseidonBoat'
import FleetTimeline from '@/components/about/FleetTimeline'
import CountUpStat from '@/components/about/CountUpStat'
import ExpandableBlock from '@/components/about/ExpandableBlock'

/** Hero altındaki kompakt istatistik şeridi için — tur/koy sayısı ayrı,
    hafif "count()" sorguları (tüm belgeleri çekmeden) — hepsi gerçek. */
const tourCountQuery = `count(*[_type == "tour" && defined(slug.current)])`
const coveCountQuery = `count(*[_type == "cove"])`

type BoatItem = {
  year?: string | null
  name?: string | null
  description?: string | null
  order?: number | null
  isActive?: boolean | null
  image?: { asset?: { _ref: string }; alt?: string | null } | null
}

type AboutPageData = {
  slug?: string | null
  seo?: { metaTitle?: string | null; metaDescription?: string | null } | null
  pageTranslations?: { en?: Record<string, unknown>; de?: Record<string, unknown>; ru?: Record<string, unknown> }
  titleTop?: string | null
  titleBottom?: string | null
  heroLogo?: { asset?: { _ref: string }; alt?: string | null } | null
  coverImage?: {
    asset?: { _ref: string }
    hotspot?: { x?: number; y?: number } | null
    crop?: unknown
    alt?: string | null
    caption?: string | null
  } | null
  intro?: PortableTextBlock[] | null
  sectionTitle?: string | null
  sectionSubtitle?: string | null
  sectionBody?: PortableTextBlock[] | null
  timelineTitle?: string | null
  timelineDescription?: string | null
  boats?: BoatItem[] | null
}

const headingBase = {
  fontFamily: 'var(--font-family-title, var(--font-family))',
  fontWeight: 600,
  textTransform: 'uppercase' as const,
  color: 'var(--secondary, #131719)',
}

const defaultBlockComponents = {
  block: {
    normal: ({ children }: { children?: React.ReactNode }) => (
      <p
        className="text-[17px] mb-4 last:mb-0"
        style={{ color: 'var(--text-color, #58595b)', lineHeight: 1.62 }}
      >
        {children}
      </p>
    ),
    h2: ({ children }: { children?: React.ReactNode }) => (
      <h2
        className="text-[21px] leading-[1.3] mb-4 mt-2"
        style={headingBase}
      >
        {children}
      </h2>
    ),
    h3: ({ children }: { children?: React.ReactNode }) => (
      <h3
        className="text-[19px] leading-[1.3] mb-3 mt-6"
        style={headingBase}
      >
        {children}
      </h3>
    ),
    h4: ({ children }: { children?: React.ReactNode }) => (
      <h4
        className="text-[17px] leading-[1.3] mb-2 mt-5"
        style={headingBase}
      >
        {children}
      </h4>
    ),
  },
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale: loc } = await params
  const locale: SiteLocale = isSiteLocale(loc) ? loc : 'tr'
  const ui = getAboutPageUiStrings(locale)
  const siteName = getSiteName()

  try {
    const row = await client.fetch<{
      seo?: { metaTitle?: string | null; metaDescription?: string | null } | null
      pageTranslations?: { en?: Record<string, unknown>; de?: Record<string, unknown>; ru?: Record<string, unknown> }
    } | null>(aboutPageMetaQuery, {}, { useCdn: false })
    const merged = mergeAboutPageSeoForLocale(
      row?.seo as Record<string, unknown> | undefined,
      row?.pageTranslations,
      locale,
    )
    // Editör pageTranslations.en/.de.seo'ya elle çeviri girmemişse anlık çeviriyle doldur.
    const patchSeo = (
      locale === 'en'
        ? row?.pageTranslations?.en?.seo
        : locale === 'de'
          ? row?.pageTranslations?.de?.seo
          : row?.pageTranslations?.ru?.seo
    ) as { metaTitle?: string; metaDescription?: string } | undefined
    const hasManualTitle = !!patchSeo?.metaTitle?.trim()
    const hasManualDescription = !!patchSeo?.metaDescription?.trim()
    const [translatedTitle, translatedDescription] =
      locale === 'tr'
        ? [merged.metaTitle, merged.metaDescription]
        : await Promise.all([
            !hasManualTitle && merged.metaTitle?.trim()
              ? translateText(merged.metaTitle, locale)
              : merged.metaTitle,
            !hasManualDescription && merged.metaDescription?.trim()
              ? translateText(merged.metaDescription, locale)
              : merged.metaDescription,
          ])
    const titleBase = translatedTitle?.trim() || ui.metaTitleFallback
    const description =
      translatedDescription?.trim()?.slice(0, 160) || ui.metaDescriptionFallback
    const title =
      titleBase.includes('|') || !siteName ? titleBase : `${titleBase} | ${siteName}`
    return buildPageMetadata({ locale, path: '/hakkimizda', title, description })
  } catch {
    const title = siteName ? `${ui.metaTitleFallback} | ${siteName}` : ui.metaTitleFallback
    return buildPageMetadata({
      locale,
      path: '/hakkimizda',
      title,
      description: ui.metaDescriptionFallback,
    })
  }
}

export default async function HakkimizdaPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: loc } = await params
  if (!isSiteLocale(loc)) notFound()
  const locale = loc as SiteLocale
  const ui = getAboutPageUiStrings(locale)

  let raw: AboutPageData | null = null
  let rawFetched: Record<string, unknown> | null = null
  try {
    const fetched = await client.fetch<AboutPageData | null>(aboutPageQuery, {}, { useCdn: false })
    rawFetched = fetched as unknown as Record<string, unknown>
    raw = mergeAboutPageLocale(fetched as unknown as Record<string, unknown>, locale) as AboutPageData | null
  } catch {
    raw = null
  }

  // Hero altındaki kompakt istatistik şeridi için gerçek tur/koy sayısı.
  let tourCount = 0
  let coveCount = 0
  try {
    ;[tourCount, coveCount] = await Promise.all([
      client.fetch<number>(tourCountQuery, {}, { useCdn: false }),
      client.fetch<number>(coveCountQuery, {}, { useCdn: false }),
    ])
  } catch {
    tourCount = 0
    coveCount = 0
  }

  let data = raw

  // Editör pageTranslations.en/.de'ye elle çeviri girmemişse, anlık makine
  // çevirisiyle doldur (aksi halde Almanca/İngilizce sayfa Türkçe kalır).
  if (data && rawFetched && locale !== 'tr') {
    const rawForTranslation = rawFetched
    const [
      titleTop,
      titleBottom,
      sectionTitle,
      sectionSubtitle,
      timelineTitle,
      timelineDescription,
      intro,
      sectionBody,
      boats,
      coverCaption,
      coverAlt,
    ] = await Promise.all([
      aboutFieldHasManualTranslation(rawForTranslation, locale, 'titleTop')
        ? data.titleTop
        : translateText(data.titleTop, locale),
      aboutFieldHasManualTranslation(rawForTranslation, locale, 'titleBottom')
        ? data.titleBottom
        : translateText(data.titleBottom, locale),
      aboutFieldHasManualTranslation(rawForTranslation, locale, 'sectionTitle')
        ? data.sectionTitle
        : translateText(data.sectionTitle, locale),
      aboutFieldHasManualTranslation(rawForTranslation, locale, 'sectionSubtitle')
        ? data.sectionSubtitle
        : translateText(data.sectionSubtitle, locale),
      aboutFieldHasManualTranslation(rawForTranslation, locale, 'timelineTitle')
        ? data.timelineTitle
        : translateText(data.timelineTitle, locale),
      aboutFieldHasManualTranslation(rawForTranslation, locale, 'timelineDescription')
        ? data.timelineDescription
        : translateText(data.timelineDescription, locale),
      aboutFieldHasManualTranslation(rawForTranslation, locale, 'intro')
        ? data.intro
        : translatePortableTextBlocks(data.intro, locale),
      aboutFieldHasManualTranslation(rawForTranslation, locale, 'sectionBody')
        ? data.sectionBody
        : translatePortableTextBlocks(data.sectionBody, locale),
      Promise.all(
        (data.boats ?? []).map(async (b, i) => ({
          ...b,
          name: aboutBoatFieldHasManualTranslation(rawForTranslation, locale, i, 'name')
            ? b.name
            : await translateText(b.name, locale),
          description: aboutBoatFieldHasManualTranslation(rawForTranslation, locale, i, 'description')
            ? b.description
            : await translateText(b.description, locale),
        }))
      ),
      translateText(data.coverImage?.caption, locale),
      translateText(data.coverImage?.alt, locale),
    ])
    data = {
      ...data,
      titleTop: titleTop || data.titleTop,
      titleBottom: titleBottom || data.titleBottom,
      sectionTitle: sectionTitle || data.sectionTitle,
      sectionSubtitle: sectionSubtitle || data.sectionSubtitle,
      timelineTitle: timelineTitle || data.timelineTitle,
      timelineDescription: timelineDescription || data.timelineDescription,
      intro: intro ?? data.intro,
      sectionBody: sectionBody ?? data.sectionBody,
      boats,
      coverImage: data.coverImage
        ? { ...data.coverImage, caption: coverCaption || data.coverImage.caption, alt: coverAlt || data.coverImage.alt }
        : data.coverImage,
    }
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-4">
        <p className="text-black/60 text-center" style={{ fontFamily: 'var(--font-family)' }}>
          {ui.loadError}
        </p>
      </div>
    )
  }

  const boats = (data.boats ?? [])
    .filter((b) => b.isActive !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((b) => ({
      ...b,
      imageUrl: b.image?.asset ? urlFor(b.image.asset).width(800).height(600).auto('format').url() : null,
      imageAlt: b.image?.alt ?? b.name ?? ui.defaultBoatImageAlt,
    }))

  const hasHeroLogo = Boolean(data.heroLogo?.asset)
  const heroLogoUrl = hasHeroLogo && data.heroLogo?.asset ? urlFor(data.heroLogo.asset).width(900).quality(90).auto('format').url() : null
  const heroLogoAlt = (data.heroLogo?.alt?.trim() || ui.metaTitleFallback).slice(0, 200)
  /* Kapak fotoğrafı (ör. tarihi gemi) — Sanity'deki hotspot odak noktası olarak kullanılır. */
  const cover = data.coverImage?.asset ? data.coverImage : null
  const coverUrl = cover ? urlFor(cover).width(2400).quality(85).auto('format').url() : null
  const coverAlt = (cover?.alt?.trim() || ui.metaTitleFallback).slice(0, 200)
  const coverCaption = cover?.caption?.trim() || null
  const coverPosition =
    cover?.hotspot && typeof cover.hotspot.x === 'number' && typeof cover.hotspot.y === 'number'
      ? `${Math.round(cover.hotspot.x * 100)}% ${Math.round(cover.hotspot.y * 100)}%`
      : '50% 50%'

  /* Hikaye bölümündeki "o zaman / bugün" çifti: filonun en eski ve en yeni
     teknesi (gerçek görseller). */
  const boatsByYear = [...boats]
    .filter((b) => b.image?.asset)
    .sort((a, b) => (parseInt(a.year ?? '0', 10) || 0) - (parseInt(b.year ?? '0', 10) || 0))
  const oldestBoat = boatsByYear[0] ?? null
  const newestBoat = boatsByYear.length > 1 ? boatsByYear[boatsByYear.length - 1] : null
  const pairOldUrl = oldestBoat?.image?.asset ? urlFor(oldestBoat.image.asset).width(900).height(1100).auto('format').url() : null
  const pairNewUrl = newestBoat?.image?.asset ? urlFor(newestBoat.image.asset).width(900).height(1100).auto('format').url() : null
  const toursHref = withLocalePath(locale, '/turlar')
  const contactHref = withLocalePath(locale, '/iletisim')

  // İstatistik şeridi: hepsi gerçek, zaten çekilmiş veriden — uydurma yok.
  // Kuruluş yılı, filodaki en eski teknenin yılından ("North Star, 1988" gibi)
  // hesaplanıyor; filo sayısı aktif teknelerin sayısı.
  const boatYears = boats
    .map((b) => parseInt(b.year ?? '', 10))
    .filter((y): y is number => Number.isFinite(y) && y > 1900)
  const foundingYear = boatYears.length > 0 ? Math.min(...boatYears) : null
  const fleetCount = boats.length
  const numberLocale =
    locale === 'tr' ? 'tr-TR' : locale === 'de' ? 'de-DE' : locale === 'ru' ? 'ru-RU' : 'en-US'

  /* Düz toUpperCase() Türkçe'de "Hikayemiz" -> "HIKAYEMIZ" yapıyor (noktalı İ
     kayboluyor); iletişim sayfasındaki ile aynı dile duyarlı dönüşüm. */
  const toHeadingUpper = (v: string) => v.trim().toLocaleUpperCase(numberLocale)

  // Hero altındaki kompakt istatistik şeridi — dördü de gerçek: kuruluş yılı
  // (filodaki en eski tekne), filo/tur/koy sayısı ise Sanity'den gelen gerçek
  // belge sayıları (uydurma yok).
  const statStripItems = [
    // Bir yıl (1988) — "1.988" gibi binlik ayraçla gösterilmemeli.
    foundingYear != null ? { value: foundingYear, suffix: '', label: ui.statFoundingYearLabel, useGrouping: false } : null,
    fleetCount > 0 ? { value: fleetCount, suffix: '+', label: ui.statFleetLabel, useGrouping: true } : null,
    tourCount > 0 ? { value: tourCount, suffix: '', label: ui.statTourLabel, useGrouping: true } : null,
    coveCount > 0 ? { value: coveCount, suffix: '', label: ui.statCoveLabel, useGrouping: true } : null,
  ].filter((item): item is { value: number; suffix: string; label: string; useGrouping: boolean } => item != null)

  // "Bize güvenebilirsiniz" kartları — hepsi sitede zaten var olan gerçek
  // politika/üyelik bilgileri (TÜRSAB/İMEAK, 24 saat iptal kuralı, hava
  // garantisi, gerçek filo sayısı); yeni bir metin uydurulmadı.
  const trustGridItems = [
    { Icon: BadgeCheck, title: ui.trustGridLicensedTitle, body: ui.trustGridLicensedBody },
    { Icon: CalendarCheck2, title: ui.trustGridCancelTitle, body: ui.trustGridCancelBody },
    { Icon: CloudSun, title: ui.trustGridWeatherTitle, body: ui.trustGridWeatherBody },
    fleetCount > 0
      ? { Icon: Ship, title: ui.trustGridFleetTitle, body: ui.trustGridFleetBody(`${fleetCount}+`) }
      : null,
  ].filter((item): item is { Icon: typeof BadgeCheck; title: string; body: string } => item != null)

  const pageLd = buildStandardPageLd({
    type: 'AboutPage',
    locale,
    url: withLocalePath(locale, '/hakkimizda'),
    homeUrl: withLocalePath(locale, '/'),
    name: ui.metaTitleFallback,
    description: ui.metaDescriptionFallback,
  })

  return (
    <div className="min-h-screen bg-white">
      {pageLd.map((d, i) => (
        <JsonLd key={i} data={d} />
      ))}
      {/* ── 1. Giriş: solda başlık, düğmeler ve rakamlar; sağda kapak fotoğrafı. ── */}
      <section className="mx-auto max-w-[1200px] px-4 pt-8 md:pt-12">
        <div className={coverUrl ? 'grid items-center gap-9 lg:grid-cols-[1fr_1.15fr] lg:gap-16' : 'mx-auto max-w-3xl'}>
          <div>
            {foundingYear != null && (
              <p className="m-0 mb-3 flex items-center gap-2.5 text-[16px] font-medium text-[var(--text-color,#58595b)]">
                <Anchor className="h-[22px] w-[22px] text-[#52565c]" strokeWidth={1.75} aria-hidden />
                {ui.ctaEyebrow(foundingYear)}
              </p>
            )}
            {hasHeroLogo && heroLogoUrl ? (
              <>
                <h1 className="sr-only">{ui.metaTitleFallback}</h1>
                <div className="relative h-[56px] w-[min(90vw,300px)] sm:h-[72px] sm:w-[min(80vw,380px)]">
                  <Image src={heroLogoUrl} alt={heroLogoAlt} fill className="object-contain object-left" sizes="(max-width: 768px) 90vw, 380px" priority />
                </div>
              </>
            ) : (
              <h1 className="pageSectionHeading">{toHeadingUpper(data.titleTop?.trim() || ui.metaTitleFallback)}</h1>
            )}
            {data.titleBottom?.trim() && (
              <p className="mb-0 mt-2 text-[18px] font-bold text-[var(--secondary,#131719)]">{data.titleBottom}</p>
            )}
            {data.timelineDescription && (
              <p className="mb-0 mt-4 max-w-[52ch] text-[16px] leading-[1.7] text-[var(--text-color,#58595b)]">
                {data.timelineDescription}
              </p>
            )}
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={toursHref}
                className="inline-flex h-11 items-center rounded-lg bg-[linear-gradient(to_right,var(--primary,#2168b8),#4f8dc7)] px-6 text-[13px] font-extrabold uppercase tracking-[0.04em] text-white transition hover:brightness-110"
              >
                {ui.heroCtaTours}
              </Link>
              <Link
                href={contactHref}
                className="inline-flex h-11 items-center rounded-lg border border-[var(--primary,#2168b8)] bg-white px-6 text-[13px] font-extrabold uppercase tracking-[0.04em] text-[var(--primary,#2168b8)] transition hover:bg-[#f4f9fd]"
              >
                {ui.heroCtaContact}
              </Link>
            </div>

            {statStripItems.length > 0 && (
              <dl className="m-0 mt-9 grid grid-cols-4 gap-3 border-t border-[#dfe3e8] pt-6">
                {statStripItems.map((item) => (
                  <div key={item.label} className="flex flex-col-reverse justify-end">
                    <dt className="mt-1.5 text-[13px] leading-snug text-[var(--text-color,#58595b)] sm:text-[14px]">{item.label}</dt>
                    <dd className="m-0">
                      <CountUpStat
                        value={item.value}
                        decimals={0}
                        suffix={item.suffix}
                        numberLocale={numberLocale}
                        useGrouping={item.useGrouping}
                        className="text-[24px] font-extrabold leading-none tabular-nums text-[var(--secondary,#131719)] sm:text-[30px]"
                      />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          {coverUrl && (
            <figure className="m-0">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#e8edf3]">
                <Image
                  src={coverUrl}
                  alt={coverAlt}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 600px"
                  className="object-cover"
                  style={{ objectPosition: coverPosition }}
                />
              </div>
              {coverCaption && (
                <figcaption className="mt-2.5 text-[14px] text-[var(--text-color,#58595b)]">{coverCaption}</figcaption>
              )}
            </figure>
          )}
        </div>
      </section>

      {/* ── 2. Hikayemiz: solda metnin tamamı, sağda "o zaman / şimdi"
          fotoğraf çifti (filonun en eski ve en yeni teknesi). Kart yok. ── */}
      {data.intro && data.intro.length > 0 && (
        <ScrollReveal>
          <section className="w-full py-16 md:py-24">
            <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-start gap-10 px-4 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
              <div>
                <h2 className="tourSectionHeading">{toHeadingUpper(ui.introEyebrow)}</h2>
                <div className="max-w-[60ch]">
                  <PortableText value={data.intro} components={defaultBlockComponents} />
                </div>
              </div>

              {pairOldUrl && pairNewUrl && (
                <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:sticky lg:top-28">
                  {[
                    { url: pairOldUrl, boat: oldestBoat },
                    { url: pairNewUrl, boat: newestBoat },
                  ].map(({ url, boat }, i) => (
                    <figure key={i} className={`m-0 ${i === 1 ? 'pt-8 sm:pt-12' : ''}`}>
                      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-[#e8edf3]">
                        <Image src={url} alt={boat?.imageAlt || ''} fill sizes="(max-width: 1024px) 50vw, 300px" className="object-cover" />
                      </div>
                      {boat?.name && (
                        <figcaption className="mt-3 text-[15px] font-bold text-[var(--secondary,#131719)]">
                          {boat.name.trim()}
                          {boat.year ? <span className="ml-2 font-medium text-[var(--text-color,#58595b)]">{boat.year}</span> : null}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              )}
            </div>
          </section>
        </ScrollReveal>
      )}

      {/* ── 3. Güvenceler: açık gri-mavi bant üzerinde tek satır, kartsız;
          ikonlar sade (zemin kutusu yok). ── */}
      {trustGridItems.length > 0 && (
        <ScrollReveal>
          <section className="w-full bg-[#f5f6f8] py-12 md:py-14">
            <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
              {trustGridItems.map(({ Icon, title, body }, i) => (
                <div key={i} className="flex items-start gap-4">
                  <Icon className="h-7 w-7 shrink-0 text-[#52565c]" strokeWidth={1.75} aria-hidden />
                  <div>
                    <h3
                      className="m-0 text-[16px] font-extrabold"
                      style={{ fontFamily: 'var(--font-family-title, var(--font-family))', color: 'var(--secondary, #131719)' }}
                    >
                      {title}
                    </h3>
                    <p className="mb-0 mt-1.5 text-[15px] leading-relaxed" style={{ color: 'var(--text-color, #58595b)' }}>
                      {body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </ScrollReveal>
      )}

      {(data.sectionTitle || data.sectionBody?.length) && (
        <ScrollReveal>
        <section className="w-full py-12 md:py-16">
          <div className="mx-auto max-w-[1200px] px-4">
            {data.sectionTitle && (
              <h2 className="pageSectionHeading text-center" style={{ fontSize: 'var(--fs-section-title)' }}>{toHeadingUpper(data.sectionTitle)}</h2>
            )}
            {data.sectionSubtitle && (
              <p className="pageSectionLead mb-8 text-center">{data.sectionSubtitle}</p>
            )}
            {data.sectionBody && data.sectionBody.length > 0 && (
              <div className="mx-auto max-w-3xl">
                <ExpandableBlock clampClassName="line-clamp-6" moreLabel={ui.readMore} lessLabel={ui.readLess}>
                  <PortableText value={data.sectionBody} components={defaultBlockComponents} />
                </ExpandableBlock>
              </div>
            )}
          </div>
        </section>
        </ScrollReveal>
      )}

      {/* ── 4. Filo: yana kayan zaman çizgisi (bkz. FleetTimeline). ── */}
      {boats.length > 0 && (
        <section className="mx-auto max-w-[1200px] px-4 py-16 md:py-24">
          <h2 className="tourSectionHeading">{ABOUT_TIMELINE_HEADING[locale]}</h2>
          <FleetTimeline boats={boats} noImageLabel={ui.noImage} label={ABOUT_TIMELINE_HEADING[locale]} locale={locale} />
        </section>
      )}

      {/* ── 5. Kapanış çağrısı ── */}
      <div className="mx-auto max-w-[1200px] px-4 pb-16 md:pb-24">
        <PhotoCta
          heading={ui.ctaTitle}
          body={ui.ctaLead}
          photoAlt={POSEIDON_BOAT_NAME}
          primary={{ href: toursHref, label: ui.ctaButton }}
          secondary={{ href: contactHref, label: ui.heroCtaContact }}
        />
      </div>
    </div>
  )
}
