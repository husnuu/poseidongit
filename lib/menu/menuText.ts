/**
 * Menü başlıklarını eşleştirme ve arama için sadeleştirir:
 * "İced Caramel Latte", "Iced caramel latte" ve "iced-caramel-latte" aynı anahtara iner.
 * Türkçe harfler (ı, ş, ğ, ç, ö, ü, İ) Latin karşılığına çevrilir.
 */
export function normalizeMenuText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ı/g, 'i')
}

/** Eşleme anahtarı: harf ve rakam dışındaki her şey atılır. */
export function menuTitleKey(title: string): string {
  return normalizeMenuText(title).replace(/[^a-z0-9]/g, '')
}
