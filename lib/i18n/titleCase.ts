/** Sanity'de tamamı büyük harfle girilmiş başlıkları ("EŞEK ADASI") kelime başı büyük hale getirir ("Eşek Adası"). */
export function toTitleCase(value: string, numberLocale: string): string {
  const t = value.trim()
  if (t !== t.toLocaleUpperCase(numberLocale)) return t
  return t
    .toLocaleLowerCase(numberLocale)
    .replace(/(^|[\s(\-/])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase(numberLocale))
}
