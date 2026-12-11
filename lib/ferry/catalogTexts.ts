import type { SiteLocale } from '@/lib/i18n/config'
import { ferryRouteFieldHasManualTranslation } from '@/lib/i18n/mergeFerryRouteLocale'
import { getTuryolRoute, type TuryolRouteTexts } from './turyolRoutes'

/**
 * Sanity'de belgesi olan bir feribot hattında (örn. cesme-sakiz) belge yalnızca
 * Türkçe yazılmışsa, EN/DE/RU sayfada metinler Türkçe kalıyordu. Kodda o hat
 * için elle yazılmış çeviri varsa (turyolRoutes.ts → page.texts), Studio'da o
 * dilde elle çeviri girilmemiş her alan buradan doldurulur. Studio'daki elle
 * çeviri her zaman önceliklidir; Türkçe sayfa hiç değişmez.
 */
export function catalogTextsFor(slug: string | null | undefined, locale: SiteLocale): TuryolRouteTexts | null {
  if (locale === 'tr' || !slug) return null
  return getTuryolRoute(slug)?.page?.texts[locale] ?? null
}

type FieldMap = Record<string, unknown>

/** `raw`: Sanity'den gelen ham belge (translations alanıyla); `merged`: dile göre birleştirilmiş hâli. */
export function applyCatalogTexts<T extends FieldMap>(
  merged: T,
  raw: FieldMap,
  slug: string | null | undefined,
  locale: SiteLocale,
  fields: Partial<Record<keyof T & string, (t: TuryolRouteTexts) => unknown>>,
): T {
  const texts = catalogTextsFor(slug, locale)
  if (!texts) return merged
  const out: FieldMap = { ...merged }
  for (const [field, pick] of Object.entries(fields) as [string, (t: TuryolRouteTexts) => unknown][]) {
    if (ferryRouteFieldHasManualTranslation(raw, locale, field)) continue
    out[field] = pick(texts)
  }
  return out as T
}
