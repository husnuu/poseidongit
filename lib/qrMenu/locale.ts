/** QR menü dili: ?lang=tr|en, yoksa tarayıcı dili (Türkçe değilse İngilizce). */
export function pickQrLocale(lang: string | string[] | undefined, acceptLanguage: string | null): 'tr' | 'en' {
  const v = Array.isArray(lang) ? lang[0] : lang
  if (v === 'tr' || v === 'en') return v
  const first = (acceptLanguage ?? '').split(',')[0]?.trim().toLowerCase() ?? ''
  if (!first) return 'tr'
  return first.startsWith('tr') ? 'tr' : 'en'
}
