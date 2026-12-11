import type { SiteLocale } from './config'

/** Sanity `menuItem.category` değerleri (schemaTypes/menuItem.ts ile aynı). */
export type MenuCategoryKey =
  | 'kokteyller'
  | 'mocktails'
  | 'alkollu_icecekler'
  | 'soft_icecekler'
  | 'siseler'
  | 'soguk_kahveler'
  | 'sicak_kahveler'
  | 'premium_caylar'
  | 'dondurmalar'
  | 'tatlilar'

export type MenuPageUi = {
  numberLocale: string
  /** Büyük harfle yazılır (CSS uppercase Türkçede "POSEİDON" yapardı). */
  eyebrow: string
  pageTitle: string
  pageIntro: string
  categoriesAriaLabel: string
  featuredTitle: string
  searchPlaceholder: string
  searchLabel: string
  clearSearch: string
  resultsCount: (n: number) => string
  noResults: (query: string) => string
  itemCount: (n: number) => string
  outOfStock: string
  emptyMenu: string
  categories: Record<MenuCategoryKey, string>
}

function ruPlural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

const TR: MenuPageUi = {
  numberLocale: 'tr-TR',
  eyebrow: 'POSEIDON · ÇEŞME',
  pageTitle: 'Tekne Menüsü',
  pageIntro: 'Teknede sunulan içecekler, kahveler ve tatlılar.',
  categoriesAriaLabel: 'Menü kategorileri',
  featuredTitle: 'Öne çıkanlar',
  searchPlaceholder: 'Menüde ara…',
  searchLabel: 'Menüde ara',
  clearSearch: 'Aramayı temizle',
  resultsCount: (n) => `${n} sonuç`,
  noResults: (q) => `“${q}” için sonuç bulunamadı.`,
  itemCount: (n) => `${n} ürün`,
  outOfStock: 'Tükendi',
  emptyMenu: 'Menüde henüz ürün yok.',
  categories: {
    kokteyller: 'Kokteyller',
    mocktails: 'Mocktailler',
    alkollu_icecekler: 'Alkollü içecekler',
    soft_icecekler: 'Soft içecekler',
    siseler: 'Şişeler',
    soguk_kahveler: 'Soğuk kahveler',
    sicak_kahveler: 'Sıcak kahveler',
    premium_caylar: 'Premium çaylar',
    dondurmalar: 'Dondurmalar',
    tatlilar: 'Tatlılar',
  },
}

const EN: MenuPageUi = {
  numberLocale: 'en-US',
  eyebrow: 'POSEIDON · ÇEŞME',
  pageTitle: 'Boat Menu',
  pageIntro: 'Drinks, coffees and desserts served on board.',
  categoriesAriaLabel: 'Menu categories',
  featuredTitle: 'Highlights',
  searchPlaceholder: 'Search the menu…',
  searchLabel: 'Search the menu',
  clearSearch: 'Clear search',
  resultsCount: (n) => `${n} ${n === 1 ? 'result' : 'results'}`,
  noResults: (q) => `No results for “${q}”.`,
  itemCount: (n) => `${n} ${n === 1 ? 'item' : 'items'}`,
  outOfStock: 'Sold out',
  emptyMenu: 'The menu has no items yet.',
  categories: {
    kokteyller: 'Cocktails',
    mocktails: 'Mocktails',
    alkollu_icecekler: 'Alcoholic drinks',
    soft_icecekler: 'Soft drinks',
    siseler: 'Bottles',
    soguk_kahveler: 'Iced coffees',
    sicak_kahveler: 'Hot coffees',
    premium_caylar: 'Premium teas',
    dondurmalar: 'Ice cream',
    tatlilar: 'Desserts',
  },
}

const DE: MenuPageUi = {
  numberLocale: 'de-DE',
  eyebrow: 'POSEIDON · ÇEŞME',
  pageTitle: 'Bootsmenü',
  pageIntro: 'Getränke, Kaffee und Desserts an Bord.',
  categoriesAriaLabel: 'Menükategorien',
  featuredTitle: 'Highlights',
  searchPlaceholder: 'Im Menü suchen…',
  searchLabel: 'Im Menü suchen',
  clearSearch: 'Suche löschen',
  resultsCount: (n) => `${n} ${n === 1 ? 'Ergebnis' : 'Ergebnisse'}`,
  noResults: (q) => `Keine Ergebnisse für „${q}“.`,
  itemCount: (n) => `${n} ${n === 1 ? 'Produkt' : 'Produkte'}`,
  outOfStock: 'Ausverkauft',
  emptyMenu: 'Im Menü gibt es noch keine Produkte.',
  categories: {
    kokteyller: 'Cocktails',
    mocktails: 'Mocktails',
    alkollu_icecekler: 'Alkoholische Getränke',
    soft_icecekler: 'Softdrinks',
    siseler: 'Flaschen',
    soguk_kahveler: 'Eiskaffee',
    sicak_kahveler: 'Heißer Kaffee',
    premium_caylar: 'Premium-Tees',
    dondurmalar: 'Eis',
    tatlilar: 'Desserts',
  },
}

const RU: MenuPageUi = {
  numberLocale: 'ru-RU',
  eyebrow: 'POSEIDON · ЧЕШМЕ',
  pageTitle: 'Меню на борту',
  pageIntro: 'Напитки, кофе и десерты на борту.',
  categoriesAriaLabel: 'Категории меню',
  featuredTitle: 'Рекомендуем',
  searchPlaceholder: 'Поиск по меню…',
  searchLabel: 'Поиск по меню',
  clearSearch: 'Очистить поиск',
  resultsCount: (n) => `${n} ${ruPlural(n, 'результат', 'результата', 'результатов')}`,
  noResults: (q) => `По запросу «${q}» ничего не найдено.`,
  itemCount: (n) => `${n} ${ruPlural(n, 'позиция', 'позиции', 'позиций')}`,
  outOfStock: 'Нет в наличии',
  emptyMenu: 'В меню пока нет позиций.',
  categories: {
    kokteyller: 'Коктейли',
    mocktails: 'Безалкогольные коктейли',
    alkollu_icecekler: 'Алкогольные напитки',
    soft_icecekler: 'Безалкогольные напитки',
    siseler: 'Бутылки',
    soguk_kahveler: 'Холодный кофе',
    sicak_kahveler: 'Горячий кофе',
    premium_caylar: 'Премиум чай',
    dondurmalar: 'Мороженое',
    tatlilar: 'Десерты',
  },
}

const MAP: Record<SiteLocale, MenuPageUi> = { tr: TR, en: EN, de: DE, ru: RU }

export function getMenuPageUi(locale: SiteLocale): MenuPageUi {
  return MAP[locale] ?? TR
}
