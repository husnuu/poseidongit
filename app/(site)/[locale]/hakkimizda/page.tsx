import { client, urlFor } from '@/lib/sanity'
import { aboutPageMetaQuery, aboutPageQuery } from '@/lib/queries'
import { BadgeCheck, CalendarCheck2, CloudSun, Ship } from 'lucide-react'
import { PortableText } from '@portabletext/react'
import type { PortableTextBlock } from '@portabletext/react'
import Image from 'next/image'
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
import NextSteps from '@/components/ui/NextSteps'
import { POSEIDON_BOAT_NAME, POSEIDON_BOAT_PHOTOS } from '@/lib/poseidonBoat'
import FleetTimeline from '@/components/about/FleetTimeline'
import CountUpStat from '@/components/about/CountUpStat'
import ExpandableBlock from '@/components/about/ExpandableBlock'
import styles from '@/components/about/About.module.css'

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

/* Kullanıcı isteği: hikayede kişi adı değil "Hantal ailesi" geçsin. Sanity'deki metin
   düzeltilince bu eşleşmeler boşa düşer ve fonksiyon silinebilir. */
const FAMILY_NAME_EDITS: [RegExp, string][] = [
  [/Kaptan Hüsnü Hantal ile (?=Çeşme)/g, ''],
  [/Kum gemisiyle (Çeşme['’]ye) gelen Hüsnü Kaptan ile ailenin/g, 'Hantal ailesinin kum gemisiyle $1 gelmesiyle'],
  [/bu dönem, oğulları ve sonraki kuşakların/g, 'bu dönem, sonraki kuşakların'],
]

function withFamilyName(blocks: PortableTextBlock[] | null | undefined) {
  return blocks?.map((block) => ({
    ...block,
    children: block.children?.map((child) =>
      typeof child.text === 'string'
        ? { ...child, text: FAMILY_NAME_EDITS.reduce((text, [from, to]) => text.replace(from, to), child.text) }
        : child,
    ),
  })) as PortableTextBlock[] | undefined
}

/* Hikaye metni: paragrafların görünümü About.module.css'te (ilk paragraf giriş gibi büyük). */
const storyComponents = {
  block: { ...defaultBlockComponents.block, normal: ({ children }: { children?: React.ReactNode }) => <p>{children}</p> },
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
    if (fetched) fetched.intro = withFamilyName(fetched.intro)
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
      imageUrl: b.image?.asset ? urlFor(b.image.asset).width(1320).height(743).auto('format').url() : null,
      imageAlt: b.image?.alt ?? b.name ?? ui.defaultBoatImageAlt,
    }))

  const hasHeroLogo = Boolean(data.heroLogo?.asset)
  const heroLogoUrl = hasHeroLogo && data.heroLogo?.asset ? urlFor(data.heroLogo.asset).width(900).quality(90).auto('format').url() : null
  const heroLogoAlt = (data.heroLogo?.alt?.trim() || ui.metaTitleFallback).slice(0, 200)
  /* Kapak fotoğrafı (ör. tarihi gemi) — Sanity'deki hotspot odak noktası olarak kullanılır. */
  const cover = data.coverImage?.asset ? data.coverImage : null
  const coverUrl = cover ? urlFor(cover).width(1200).quality(85).auto('format').url() : null
  const coverAlt = (cover?.alt?.trim() || ui.coverCaption).slice(0, 200)
  const coverCaption = cover?.caption?.trim() || ui.coverCaption
  const coverPosition =
    cover?.hotspot && typeof cover.hotspot.x === 'number' && typeof cover.hotspot.y === 'number'
      ? `${Math.round(cover.hotspot.x * 100)}% ${Math.round(cover.hotspot.y * 100)}%`
      : '50% 50%'

  /* Mozaik: solda kapak fotoğrafı (Çeşme iskelesi, 1975), sağda bugünkü tekne ve filonun en eski teknesi. */
  const oldestBoat = [...boats]
    .filter((b) => b.imageUrl && parseInt(b.year ?? '', 10) > 0)
    .sort((a, b) => parseInt(a.year!, 10) - parseInt(b.year!, 10))[0]
  const mosaic = [
    coverUrl ? { url: coverUrl, alt: coverAlt, caption: coverCaption, position: coverPosition } : null,
    { url: POSEIDON_BOAT_PHOTOS[0], alt: POSEIDON_BOAT_NAME, caption: `${POSEIDON_BOAT_NAME} · ${ui.pairTodayLabel}`, position: undefined },
    oldestBoat
      ? {
          url: oldestBoat.imageUrl!,
          alt: oldestBoat.imageAlt,
          caption: [oldestBoat.name?.trim(), oldestBoat.year?.trim()].filter(Boolean).join(' · '),
          position: undefined,
        }
      : null,
  ].filter((p) => p != null)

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
      <div className={styles.page}>
        <header className={styles.hero}>
          <p className={styles.since}>
            {[data.titleBottom?.trim(), foundingYear != null ? ui.ctaEyebrow(foundingYear) : null].filter(Boolean).join(' · ')}
          </p>
          {heroLogoUrl ? (
            <>
              <h1 className="sr-only">{ui.metaTitleFallback}</h1>
              <div className={styles.logo}>
                <Image src={heroLogoUrl} alt={heroLogoAlt} fill className="object-contain" sizes="380px" priority />
              </div>
            </>
          ) : (
            <h1 className="pageSectionHeading">{toHeadingUpper(data.titleTop?.trim() || ui.metaTitleFallback)}</h1>
          )}
          {data.timelineDescription && <p className={styles.lead}>{data.timelineDescription}</p>}
        </header>

        <div className={styles.mosaic}>
          {mosaic.map((p, i) => (
            <figure key={p.url} className={styles.photo}>
              <Image
                src={p.url}
                alt={p.alt}
                fill
                priority={i === 0}
                sizes={i === 0 ? '(max-width: 767px) 100vw, 750px' : '(max-width: 767px) 50vw, 370px'}
                style={{ objectPosition: p.position }}
              />
              {p.caption ? <figcaption>{p.caption}</figcaption> : null}
            </figure>
          ))}
        </div>

        {statStripItems.length > 0 && (
          <dl className={styles.stats}>
            {statStripItems.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>
                  <CountUpStat
                    value={item.value}
                    suffix={item.suffix}
                    numberLocale={numberLocale}
                    useGrouping={item.useGrouping}
                    className={styles.statValue}
                  />
                </dd>
              </div>
            ))}
          </dl>
        )}

        {data.intro && data.intro.length > 0 && (
          <section className={styles.story} aria-labelledby="about-story">
            <h2 id="about-story" className="tourSectionHeading">
              {toHeadingUpper(ui.introEyebrow)}
            </h2>
            <div className={styles.storyText}>
              <PortableText value={data.intro} components={storyComponents} />
            </div>
          </section>
        )}

        {boats.length > 0 && (
          <section className={styles.section} aria-labelledby="about-fleet">
            <h2 id="about-fleet" className="tourSectionHeading">
              {ABOUT_TIMELINE_HEADING[locale]}
            </h2>
            <FleetTimeline boats={boats} noImageLabel={ui.noImage} label={ABOUT_TIMELINE_HEADING[locale]} />
          </section>
        )}

        <section className={styles.section} aria-labelledby="about-trust">
          <h2 id="about-trust" className="tourSectionHeading">
            {ui.trustGridTitle}
          </h2>
          <ul className={styles.trust}>
            {trustGridItems.map(({ Icon, title, body }) => (
              <li key={title}>
                <Icon strokeWidth={1.75} aria-hidden />
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        </section>

        {(data.sectionTitle || data.sectionBody?.length) && (
          <section className={styles.extra}>
            {data.sectionTitle && (
              <h2 className="tourSectionHeading text-center">{toHeadingUpper(data.sectionTitle)}</h2>
            )}
            {data.sectionSubtitle && <p className="pageSectionLead mb-8 text-center">{data.sectionSubtitle}</p>}
            {data.sectionBody && data.sectionBody.length > 0 && (
              <ExpandableBlock clampClassName="line-clamp-6" moreLabel={ui.readMore} lessLabel={ui.readLess}>
                <PortableText value={data.sectionBody} components={defaultBlockComponents} />
              </ExpandableBlock>
            )}
          </section>
        )}

        <NextSteps locale={locale} heading={ui.ctaTitle} text={ui.ctaLead} />
      </div>
    </div>
  )
}
