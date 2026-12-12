import { unstable_cache } from 'next/cache'
import { client, SANITY_CACHE_TAG, safeSanityImageUrl } from '@/lib/sanity'
import { translateText } from '@/lib/i18n/runtimeTranslate'
import { withLocalePath } from '@/lib/i18n/paths'
import { isHhmm, toMin, fromMin } from './tourState'
import { ONBOARD_TOUR_SLUG } from './config'
import type { CoveGuide, DayProgram, L10n, ProgramStop } from './types'

/**
 * Poseidon Onboard — sitedeki gerçek veriden okunan kısım (Sanity). Tur programı, koylar,
 * tekne bilgisi ve SSS Studio'da değiştiğinde webhook ('sanity' etiketi) ile, gelmezse
 * en geç 5 dakikada portala yansır.
 */

type ImageRef = { asset?: { _ref?: string } } | null | undefined

type RawItinerary = { time?: string | null; title?: string | null; description?: string | null; tag?: string | null; image?: ImageRef }
type RawFaq = { question?: string | null; answer?: unknown }
type RawCove = {
  slug?: string | null
  title?: string | null
  description?: string | null
  image?: ImageRef
  highlights?: string[] | null
  activities?: string[] | null
  en?: { title?: string | null; description?: string | null; slug?: string | null; highlights?: string[] | null; activities?: string[] | null } | null
}
type RawTicketClass = { key?: string | null; label?: string | null; description?: string | null; bullets?: string[] | null }

type RawOnboard = {
  tour: {
    title?: string | null
    itinerary?: RawItinerary[] | null
    faqs?: RawFaq[] | null
    reviewsUrl?: string | null
    quickFacts?: { startTime?: string | null; meetingLocation?: string | null; returnTime?: string | null } | null
    ticketClasses?: RawTicketClass[] | null
    boat?: { name?: string | null; amenities?: string[] | null; wc?: number | null; coverImage?: ImageRef } | null
    en?: { title?: string | null; itinerary?: RawItinerary[] | null; faqs?: RawFaq[] | null } | null
  } | null
  coves: RawCove[] | null
  sunsetImage?: ImageRef
  yachtImage?: ImageRef
  contact?: { phone?: string | null; whatsapp?: string | null } | null
  logoUrl?: string | null
}

const onboardQuery = `{
  "tour": *[_type == "tour" && slug.current == $slug][0]{
    title,
    itinerary[]{ time, title, description, tag, image{ asset } },
    faqs[]{ question, answer },
    reviewsUrl,
    quickFacts{ startTime, meetingLocation, returnTime },
    ticketClasses[]{ key, label, description, bullets },
    boat->{ name, amenities, "wc": specs.wc, coverImage{ asset } },
    "en": translations.en{ title, itinerary[]{ time, title, description, tag }, faqs[]{ question, answer } }
  },
  "coves": *[_type == "cove" && defined(slug.current)] | order(coalesce(order, 999) asc, title asc){
    "slug": slug.current, title, description, image{ asset }, highlights, activities,
    "en": translations.en{ title, description, "slug": slug.current, highlights, activities }
  },
  "sunsetImage": *[_type == "tour" && slug.current == "guenbatimi-turu"][0].mainImage{ asset },
  "yachtImage": *[_type == "yachtRental" && isActive != false && defined(mainImage.asset)] | order(isFeatured desc)[0].mainImage{ asset },
  "contact": *[_type == "siteSettings"][0].contactInfo{ phone, whatsapp },
  "logoUrl": *[_type == "siteSettings"][0].logo.asset->url
}`

export type OnboardSanityData = {
  tourTitle: L10n
  standard: DayProgram
  coves: CoveGuide[]
  boat: { name: string | null; imageUrl: string | null; wc: number | null; amenities: string[] }
  classBullets: Record<'eco' | 'premium' | 'first', string[]>
  meetingPoint: string | null
  boardingTime: string | null
  reviewsUrl: string | null
  faqs: { q: L10n; a: L10n }[]
  images: { yacht: string | null; sunset: string | null }
  contact: { phone: string | null; whatsapp: string | null }
  logoUrl: string | null
}

const img = (src: ImageRef, w: number) => safeSanityImageUrl(src?.asset?._ref ? src : null, (b) => b.width(w).auto('format').quality(75))

/** Sanity'deki tur adları bazen büyük harf (ör. "EŞEK ADASI"): başlık biçimine çevir. */
function tidyTitle(s: string): string {
  const t = s.trim().replace(/\s+/g, ' ')
  if (t !== t.toLocaleUpperCase('tr')) return t
  return t
    .toLocaleLowerCase('tr')
    .split(' ')
    .map((w) => (w ? w[0].toLocaleUpperCase('tr') + w.slice(1) : w))
    .join(' ')
}

function plain(v: unknown): string {
  if (typeof v === 'string') return v
  if (Array.isArray(v)) {
    return v
      .map((b) => (b && typeof b === 'object' && Array.isArray((b as { children?: unknown[] }).children) ? ((b as { children: { text?: string }[] }).children.map((c) => c.text ?? '').join('')) : ''))
      .filter(Boolean)
      .join('\n\n')
  }
  return ''
}

async function en(trText: string, enText: string | null | undefined): Promise<string> {
  const e = enText?.trim()
  if (e) return e
  if (!trText.trim()) return ''
  try {
    return (await translateText(trText, 'en')) || trText
  } catch {
    return trText
  }
}

/** Itinerary adından koy slug'ı (Koyları keşfet bağlantısı). */
function coveSlugFor(title: string, coves: RawCove[]): string | null {
  const t = title.toLocaleLowerCase('tr')
  const hit = coves.find((c) => {
    const ct = (c.title ?? '').toLocaleLowerCase('tr')
    const first = ct.replace(/\(.*?\)/g, '').trim()
    return (first && t.includes(first)) || (ct.includes('akvaryum') && t.includes('akvaryum'))
  })
  return hit?.slug ?? null
}

async function load(): Promise<OnboardSanityData> {
  const raw = await client.fetch<RawOnboard>(onboardQuery, { slug: ONBOARD_TOUR_SLUG })
  const tour = raw?.tour ?? null
  const coves = raw?.coves ?? []
  const itinerary = (tour?.itinerary ?? []).filter((r) => isHhmm(r.time?.trim()) && r.title?.trim())
  const enItin = tour?.en?.itinerary ?? []

  const stops: ProgramStop[] = await Promise.all(
    itinerary.map(async (r, i) => {
      const last = i === itinerary.length - 1
      const kind: ProgramStop['kind'] = i === 0 ? 'departure' : last ? 'arrival' : 'stop'
      const e = enItin[i]
      const tag = r.tag?.trim() || null
      const titleTr = r.title!.trim()
      return {
        id: `s${i + 1}`,
        time: r.time!.trim(),
        departAt: null,
        kind,
        title: { tr: titleTr, en: await en(titleTr, e?.title) },
        description: { tr: r.description?.trim() ?? '', en: await en(r.description?.trim() ?? '', e?.description) },
        tag,
        coveSlug: kind === 'stop' ? coveSlugFor(titleTr, coves) : null,
        imageUrl: img(r.image, 1200),
        swim: kind === 'stop',
        lunch: kind === 'stop' && !!tag && /yemek|öğle/i.test(tag),
      }
    }),
  )

  // Öğle yemeği penceresi: yemek durağına varıştan 30 dk sonra başlar, oradan ayrılışa kadar sürer.
  let lunch: DayProgram['lunch'] = null
  const li = stops.findIndex((s) => s.lunch)
  if (li > 0 && li + 1 < stops.length) {
    const start = toMin(stops[li].time) + 30
    const end = toMin(stops[li + 1].time) - 15
    if (end > start) lunch = { start: fromMin(start), end: fromMin(end) }
  }

  const coveGuides: CoveGuide[] = await Promise.all(
    coves
      .filter((c) => c.slug && c.title)
      .map(async (c) => {
        const titleTr = tidyTitle(c.title!)
        const enSlug = c.en?.slug?.trim() || c.slug!
        return {
          slug: c.slug!,
          title: { tr: titleTr, en: c.en?.title?.trim() || (await en(titleTr, null)) },
          description: { tr: c.description?.trim() ?? '', en: await en(c.description?.trim() ?? '', c.en?.description) },
          imageUrl: img(c.image, 1200),
          highlights: (c.highlights ?? []).filter(Boolean),
          activities: (c.activities ?? []).filter(Boolean),
          href: { tr: `/koylar/${c.slug}`, en: withLocalePath('en', `/koylar/${enSlug}`) },
        }
      }),
  )

  const bullets = (key: string) => {
    const tc = (tour?.ticketClasses ?? []).find((t) => t.key === key)
    return (tc?.bullets ?? []).map((b) => b.trim()).filter(Boolean)
  }

  const faqsTr = tour?.faqs ?? []
  const faqsEn = tour?.en?.faqs ?? []
  const faqs = await Promise.all(
    faqsTr
      .filter((f) => f.question?.trim())
      .map(async (f, i) => {
        const q = f.question!.trim()
        const a = plain(f.answer).trim()
        const fe = faqsEn.find((x, j) => j === i)
        return { q: { tr: q, en: await en(q, fe?.question) }, a: { tr: a, en: await en(a, plain(fe?.answer)) } }
      }),
  )

  const titleTr = tour?.title?.split('–')[0]?.trim() || 'Çeşme Adalar & Koylar Turu'
  const start = tour?.quickFacts?.startTime?.trim()
  return {
    tourTitle: { tr: titleTr, en: tour?.en?.title?.trim() ? tidyTitle(tour.en.title.trim()) : await en(titleTr, null) },
    standard: { stops, lunch },
    coves: coveGuides,
    boat: {
      name: tour?.boat?.name?.trim() || null,
      imageUrl: img(tour?.boat?.coverImage, 1400),
      wc: typeof tour?.boat?.wc === 'number' && tour.boat.wc > 0 ? tour.boat.wc : null,
      amenities: (tour?.boat?.amenities ?? []).filter(Boolean),
    },
    classBullets: { eco: bullets('eco'), premium: bullets('premium'), first: bullets('first') },
    meetingPoint: tour?.quickFacts?.meetingLocation?.trim() || null,
    boardingTime: isHhmm(start) ? start : null,
    reviewsUrl: tour?.reviewsUrl?.trim() || null,
    faqs,
    images: { yacht: img(raw?.yachtImage, 1200), sunset: img(raw?.sunsetImage, 1200) },
    contact: { phone: raw?.contact?.phone?.trim() || null, whatsapp: raw?.contact?.whatsapp?.trim() || null },
    logoUrl: raw?.logoUrl?.startsWith('https://cdn.sanity.io/') ? raw.logoUrl : null,
  }
}

const cached = unstable_cache(load, ['onboard-sanity-v1'], { revalidate: 300, tags: [SANITY_CACHE_TAG] })

const EMPTY: OnboardSanityData = {
  tourTitle: { tr: 'Çeşme Adalar & Koylar Turu', en: 'Çeşme Islands & Bays Tour' },
  standard: { stops: [], lunch: null },
  coves: [],
  boat: { name: null, imageUrl: null, wc: null, amenities: [] },
  classBullets: { eco: [], premium: [], first: [] },
  meetingPoint: null,
  boardingTime: null,
  reviewsUrl: null,
  faqs: [],
  images: { yacht: null, sunset: null },
  contact: { phone: null, whatsapp: null },
  logoUrl: null,
}

export async function getOnboardSanity(): Promise<OnboardSanityData> {
  try {
    return await cached()
  } catch (e) {
    console.error('[onboard] Sanity verisi okunamadı', e)
    return EMPTY
  }
}
