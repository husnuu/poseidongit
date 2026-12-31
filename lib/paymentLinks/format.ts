/**
 * Ödeme linki — müşteriye giden metinlerde (WhatsApp mesajı, e-posta) kullanılan biçimlendirme.
 * Saf modül: yalnızca Intl kullanır.
 */
import type { SiteLocale } from '@/lib/i18n/config'

const LOCALE_TAG: Record<SiteLocale, string> = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }

/** 7050 → "₺7.050" (tr) · "₺7,050" (en) · "7.050 ₺" (de) · "7 050 ₺" (ru). */
export function formatLinkMoney(amount: number, locale: SiteLocale, currency = 'TRY'): string {
  try {
    return new Intl.NumberFormat(LOCALE_TAG[locale], {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${amount} ${currency}`
  }
}

/** "2027-07-25" → "25 Temmuz 2027 Pazar" (müşterinin dilinde; gün kayması olmasın diye UTC). */
export function formatLinkDate(dateStr: string, locale: SiteLocale, options: { weekday?: boolean; year?: boolean } = {}): string {
  const d = new Date(`${String(dateStr).slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return String(dateStr ?? '')
  return d.toLocaleDateString(LOCALE_TAG[locale], {
    day: 'numeric',
    month: 'long',
    ...(options.year !== false && { year: 'numeric' as const }),
    ...(options.weekday !== false && { weekday: 'long' as const }),
    timeZone: 'UTC',
  })
}

/** "10:50:00" → "10:50"; saat yoksa boş. */
export function formatLinkTime(time: string | null | undefined): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(time ?? '').trim())
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
}

/** Tarih + saat tek satır: "25 Temmuz 2027 Pazar, 10:50". */
export function formatLinkDateTime(dateStr: string, time: string | null | undefined, locale: SiteLocale): string {
  const date = dateStr ? formatLinkDate(dateStr, locale) : ''
  const t = formatLinkTime(time)
  return [date, t].filter(Boolean).join(', ')
}
