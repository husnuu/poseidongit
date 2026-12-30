import type { SiteLocale } from './config'
import { DEFAULT_LOCALE } from './config'
import { canonicalDetailSlug, detailSlugNeedingRedirect, localizeDetailSlug } from './localeSlugMap'

/**
 * Dosya sistemi / App Router segmentleri (Türkçe kök).
 * Gelen URL takma adları bunlara çözülür; giden linklerde tersine çevrilir.
 */
const CANONICAL_FIRST_SEGMENTS = new Set([
  'hakkimizda',
  'turlar',
  'koylar',
  'sik-sorulanlar',
  'yat-kiralama',
  'yat-kapora',
  'yardim-merkezi',
  'yasal',
  'rezervasyon',
  'bilet',
  'contact',
  'blog',
  'tur',
  'menu',
  'feribot',
  'degerlendirme',
])

const EN_FIRST_IN: Record<string, string> = {
  about: 'hakkimizda',
  tour: 'tur',
  tours: 'turlar',
  faq: 'sik-sorulanlar',
  coves: 'koylar',
  'yacht-charter': 'yat-kiralama',
  'yacht-deposit': 'yat-kapora',
  'help-center': 'yardim-merkezi',
  legal: 'yasal',
  booking: 'rezervasyon',
  ticket: 'bilet',
  ferry: 'feribot',
  review: 'degerlendirme',
  // NOT: 'iletisim' BURAYA eklenmiyor — 'contact' zaten kanonik segment adı
  // (İngilizce çevirisi yok/gerekmiyor). Eskiden buradaki `iletisim: 'contact'`
  // girdisi geri döndürüldüğünde (EN_FIRST_OUT) yanlışlıkla İngilizce genel
  // URL'yi "/en/iletisim" (Türkçe kelime) yapıyordu — canonical/hreflang artık
  // doğru şekilde "/en/contact" üretiyor. Eski "/en/iletisim" linkleri hâlâ
  // çalışır: aşağıdaki `normalizeFirstSegmentIn`'deki özel durum bunu handle eder.
}

const DE_FIRST_IN: Record<string, string> = {
  'uber-uns': 'hakkimizda',
  tour: 'tur',
  touren: 'turlar',
  faq: 'sik-sorulanlar',
  buchten: 'koylar',
  yachtcharter: 'yat-kiralama',
  hilfe: 'yardim-merkezi',
  rechtliches: 'yasal',
  buchung: 'rezervasyon',
  ticket: 'bilet',
  kontakt: 'contact',
  yachtkaution: 'yat-kapora',
  speisekarte: 'menu',
  faehre: 'feribot',
  bewertung: 'degerlendirme',
}

/** Rusça (Kiril) URL segmentleri — EN/DE ile aynı kural: o dildeki gerçek kelime. */
const RU_FIRST_IN: Record<string, string> = {
  'о-нас': 'hakkimizda',
  тур: 'tur',
  туры: 'turlar',
  faq: 'sik-sorulanlar',
  бухты: 'koylar',
  'аренда-яхт': 'yat-kiralama',
  'залог-яхты': 'yat-kapora',
  помощь: 'yardim-merkezi',
  правовая: 'yasal',
  бронирование: 'rezervasyon',
  билет: 'bilet',
  контакты: 'contact',
  блог: 'blog',
  меню: 'menu',
}

/** Kök domain (locale yok) için İngilizce kısayollar → kanonik */
const TR_ROOT_ALIASES: Record<string, string> = {
  ...EN_FIRST_IN,
}

const EN_FIRST_OUT: Record<string, string> = Object.fromEntries(
  Object.entries(EN_FIRST_IN).map(([k, v]) => [v, k])
) as Record<string, string>

const DE_FIRST_OUT: Record<string, string> = Object.fromEntries(
  Object.entries(DE_FIRST_IN).map(([k, v]) => [v, k])
) as Record<string, string>

const RU_FIRST_OUT: Record<string, string> = Object.fromEntries(
  Object.entries(RU_FIRST_IN).map(([k, v]) => [v, k])
) as Record<string, string>

const HELP_SUB_IN_EN: Record<string, string> = { category: 'kategori' }
const HELP_SUB_IN_DE: Record<string, string> = { kategorie: 'kategori' }
const HELP_SUB_IN_RU: Record<string, string> = { категория: 'kategori' }

const HELP_SUB_OUT_EN: Record<string, string> = { kategori: 'category' }
const HELP_SUB_OUT_DE: Record<string, string> = { kategori: 'kategorie' }
const HELP_SUB_OUT_RU: Record<string, string> = { kategori: 'категория' }

const REZ_SUB_IN_EN: Record<string, string> = { manage: 'yonet' }
const REZ_SUB_IN_DE: Record<string, string> = { verwalten: 'yonet' }
const REZ_SUB_IN_RU: Record<string, string> = { управление: 'yonet' }

const REZ_SUB_OUT_EN: Record<string, string> = { yonet: 'manage' }
const REZ_SUB_OUT_DE: Record<string, string> = { yonet: 'verwalten' }
const REZ_SUB_OUT_RU: Record<string, string> = { yonet: 'управление' }

function normalizeFirstSegmentIn(locale: SiteLocale, seg: string): string {
  const key = seg.toLowerCase()
  if (key === 'iletisim') return 'contact'
  if (CANONICAL_FIRST_SEGMENTS.has(key)) return key
  if (locale === 'en') return EN_FIRST_IN[key] ?? seg
  if (locale === 'de') return DE_FIRST_IN[key] ?? seg
  if (locale === 'ru') return RU_FIRST_IN[key] ?? seg
  return TR_ROOT_ALIASES[key] ?? seg
}

function normalizeHelpSubIn(locale: SiteLocale, seg: string): string {
  const key = seg.toLowerCase()
  if (key === 'kategori') return 'kategori'
  if (locale === 'en') return HELP_SUB_IN_EN[key] ?? seg
  if (locale === 'de') return HELP_SUB_IN_DE[key] ?? seg
  if (locale === 'ru') return HELP_SUB_IN_RU[key] ?? seg
  return seg
}

function normalizeRezSubIn(locale: SiteLocale, seg: string): string {
  const key = seg.toLowerCase()
  if (key === 'yonet') return 'yonet'
  if (locale === 'en') return REZ_SUB_IN_EN[key] ?? seg
  if (locale === 'de') return REZ_SUB_IN_DE[key] ?? seg
  if (locale === 'ru') return REZ_SUB_IN_RU[key] ?? seg
  return seg
}

/** 'ru' için linkler bilerek Türkçe (kanonik) segmentlerle üretiliyor — Kiril
    URL çevirisi istenmedi; sadece İÇERİK Rusçaya çevrilsin, adres çubuğu Türkçe kalsın.
    (RU_FIRST_IN/RU_FIRST_OUT yine de duruyor: biri elle bir Kiril linki yazarsa/paylaşırsa
    gelen tarafta hâlâ doğru sayfaya düşer — sadece biz artık böyle bir link ÜRETMİYORUZ.) */
function localizeFirstSegmentOut(locale: SiteLocale, seg: string): string {
  if (locale === 'en') return EN_FIRST_OUT[seg] ?? seg
  if (locale === 'de') return DE_FIRST_OUT[seg] ?? seg
  return seg
}

function localizeHelpSubOut(locale: SiteLocale, seg: string): string {
  if (seg !== 'kategori') return seg
  if (locale === 'en') return HELP_SUB_OUT_EN.kategori
  if (locale === 'de') return HELP_SUB_OUT_DE.kategori
  return seg
}

function localizeRezSubOut(locale: SiteLocale, seg: string): string {
  if (seg !== 'yonet') return seg
  if (locale === 'en') return REZ_SUB_OUT_EN.yonet
  if (locale === 'de') return REZ_SUB_OUT_DE.yonet
  if (locale === 'ru') return REZ_SUB_OUT_RU.yonet
  return seg
}

/**
 * Adres çubuğu / middleware: locale çıkarılmış path → App Router’ın beklediği kanonik path.
 * Örn. en + `/about` → `/hakkimizda`, en + `/help-center/category/foo` → `/yardim-merkezi/kategori/foo`
 */
/** `request.nextUrl.pathname` Kiril/özel karakterli segmentleri yüzde-kodlanmış bırakır
    (örn. "о-нас" → "%D0%BE-%D0%BD%D0%B0%D1%81") — eşleştirmeden önce çözülmesi gerekir. */
function safeDecodeSegment(seg: string): string {
  try {
    return decodeURIComponent(seg)
  } catch {
    return seg
  }
}

export function incomingPathToCanonicalRoute(locale: SiteLocale, pathWithoutLocale: string): string {
  if (!pathWithoutLocale || pathWithoutLocale === '/') return '/'
  const segments = pathWithoutLocale.split('/').filter(Boolean).map(safeDecodeSegment)
  const out: string[] = []
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    if (i === 0) {
      out.push(normalizeFirstSegmentIn(locale, seg))
      continue
    }
    const prevCanonical = out[i - 1]
    if (prevCanonical === 'yardim-merkezi' && i === 1) {
      out.push(normalizeHelpSubIn(locale, seg))
      continue
    }
    if (prevCanonical === 'rezervasyon' && i === 1) {
      out.push(normalizeRezSubIn(locale, seg))
      continue
    }
    if (i === 1) {
      // Otomatik çevrilmiş detay slug'ı → Türkçe slug (örn. en /tour/sunset-tour → /tur/guenbatimi-turu)
      out.push(canonicalDetailSlug(locale, prevCanonical, seg))
      continue
    }
    out.push(seg)
  }
  return `/${out.join('/')}`
}

/**
 * Kanonik iç path (Sanity / kod) → o dildeki kamuya açık path (/en öneki hariç).
 * Örn. en + `/hakkimizda` → `/about`
 */
export function canonicalRouteToPublicPath(locale: SiteLocale, canonicalPath: string): string {
  if (locale === DEFAULT_LOCALE) {
    return canonicalPath === '' ? '/' : canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`
  }
  const raw = !canonicalPath || canonicalPath === '/' ? '/' : canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`
  if (raw === '/') return '/'
  const segments = raw.split('/').filter(Boolean)
  const out: string[] = []
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    if (i === 0) {
      out.push(localizeFirstSegmentOut(locale, seg))
      continue
    }
    const prevCanonical = segments[i - 1]
    if (prevCanonical === 'yardim-merkezi' && i === 1) {
      out.push(localizeHelpSubOut(locale, seg))
      continue
    }
    if (prevCanonical === 'rezervasyon' && i === 1) {
      out.push(localizeRezSubOut(locale, seg))
      continue
    }
    if (i === 1) {
      out.push(localizeDetailSlug(locale, prevCanonical, seg))
      continue
    }
    out.push(seg)
  }
  return `/${out.join('/')}`
}

/**
 * Yabancı dildeki bir istek için olması gereken kamuya açık path'in KANONİK
 * iç karşılığı (çağıran `withLocalePath` ile adrese çevirip gelenle karşılaştırır):
 * Türkçe bölüm adı (/en/turlar), Türkçe detay slug'ı (/en/tour/guenbatimi-turu)
 * veya emekli otomatik slug'la gelinmişse fark oluşur ve middleware 301 verir.
 */
export function expectedCanonicalRoute(locale: SiteLocale, pathWithoutLocale: string): string {
  const canonical = incomingPathToCanonicalRoute(locale, pathWithoutLocale)
  const segments = pathWithoutLocale.split('/').filter(Boolean).map(safeDecodeSegment)
  if (locale === DEFAULT_LOCALE || segments.length !== 2) return canonical
  const first = normalizeFirstSegmentIn(locale, segments[0])
  const slug = detailSlugNeedingRedirect(locale, first, segments[1])
  return slug ? `/${first}/${slug}` : canonical
}
