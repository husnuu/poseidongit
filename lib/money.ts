import type { SiteLocale } from '@/lib/i18n/config'

/** Tutarın her yerde aynı yazılışı: "1.410 ₺" (sitede, e-postada ve bilette). */
export function formatMoney(amount: number, currency = 'TRY', locale: SiteLocale = 'tr'): string {
  const tag = { tr: 'tr-TR', en: 'en-US', de: 'de-DE', ru: 'ru-RU' }[locale]
  const value = amount.toLocaleString(tag, { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })
  return `${value}\u00a0${currency === 'TRY' ? '₺' : currency}`
}
