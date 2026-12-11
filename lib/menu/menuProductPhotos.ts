import { menuTitleKey } from './menuText'

/**
 * Bar menüsündeki hazırlanan ürünler (kahveler, limonata, waffle…) için seçilmiş fotoğraflar.
 * Dosyalar `public/menu/products/` altında. Kaynak: Pexels (ticari kullanım serbest, kaynak
 * belirtme zorunlu değil). Her satırdaki numara pexels.com/photo/<numara> sayfasıdır.
 *
 * Markalı paketli ürünler (bira, Cornetto, Magnum, kola, bisküvi…) burada YOK: onlarda
 * Sanity'deki gerçek ambalaj görseli gösterilir, başka bir ürünün fotoğrafı konmaz.
 *
 * Studio'da bir ürüne MENU_PHOTOS_CURATED_AT tarihinden SONRA yeni görsel yüklenirse o görsel
 * bu listedeki fotoğrafın önüne geçer (bkz. lib/menu/mapMenuItem.ts).
 */
export const MENU_PHOTOS_CURATED_AT = '2026-12-06T00:00:00Z'

export type CuratedMenuPhoto = {
  src: string
  /** Fotoğrafın ortalama rengi: görsel yüklenirken arka plan. */
  color: string
  /** "Öne çıkanlar" şeridinde gösterilsin mi (sıra = dizideki sıra). */
  featured?: boolean
}

/** Anahtar: Sanity'deki ürün adı (Türkçe, olduğu gibi yazılır; eşleşme menuTitleKey ile). */
const PHOTOS: Array<[title: string, photo: CuratedMenuPhoto]> = [
  // Öne çıkanlar (sıralı)
  ['Iced Caramel Macchiato', { src: '/menu/products/iced-caramel-macchiato.jpg', color: '#d39878', featured: true }], // 27548786
  ['Waffle(Dondurmalı)', { src: '/menu/products/waffle-dondurmali.jpg', color: '#4d3d2d', featured: true }], // 20081528
  ['Türk Kahvesi', { src: '/menu/products/turk-kahvesi.jpg', color: '#54423a', featured: true }], // 39338758
  ['Limonata', { src: '/menu/products/limonata.jpg', color: '#b58045', featured: true }], // 16976656
  ['Cold Brew', { src: '/menu/products/cold-brew.jpg', color: '#533c29', featured: true }], // 33241858
  ['Iced Matcha Latte', { src: '/menu/products/iced-matcha-latte.jpg', color: '#757c5c', featured: true }], // 35470496
  ['Cappucino', { src: '/menu/products/cappuccino.jpg', color: '#70635c', featured: true }], // 2096840
  // Sıcak kahveler
  ['Cappuccino', { src: '/menu/products/cappuccino.jpg', color: '#70635c' }],
  ['Americano', { src: '/menu/products/americano.jpg', color: '#aaa5a0' }], // 19573020
  ['Espresso', { src: '/menu/products/espresso.jpg', color: '#37271d' }], // 18604200
  ['Flat White', { src: '/menu/products/flat-white.jpg', color: '#72787a' }], // 36851643
  ['Latte', { src: '/menu/products/latte.jpg', color: '#c0b6b5' }], // 4913342
  // Soğuk kahveler
  ['Frappe', { src: '/menu/products/frappe.jpg', color: '#6c4c39' }], // 6897909
  ['Iced Americano', { src: '/menu/products/iced-americano.jpg', color: '#bdaba4' }], // 5741238
  ['Iced Caramel Latte', { src: '/menu/products/iced-caramel-latte.jpg', color: '#af9781' }], // 15086185
  ['Iced Latte', { src: '/menu/products/iced-latte.jpg', color: '#312a24' }], // 29621585
  ['Iced Vanilla Latte', { src: '/menu/products/iced-vanilla-latte.jpg', color: '#b6b8ae' }], // 38519299
  // Soft içecekler (hazırlanan)
  ['Cool Lime', { src: '/menu/products/cool-lime.jpg', color: '#798683' }], // 26627743
  ['Buzlaş', { src: '/menu/products/buzlas.jpg', color: '#d6b8b6' }], // 39536484
  // Tatlılar
  ['Mozaik Kek', { src: '/menu/products/mozaik-kek.jpg', color: '#775d42' }], // 34360287
]

const BY_KEY = new Map<string, CuratedMenuPhoto & { featuredRank: number | null }>()
PHOTOS.forEach(([title, photo], index) => {
  const key = menuTitleKey(title)
  if (!BY_KEY.has(key)) BY_KEY.set(key, { ...photo, featuredRank: photo.featured ? index : null })
})

export function curatedMenuPhoto(title: string): (CuratedMenuPhoto & { featuredRank: number | null }) | null {
  return BY_KEY.get(menuTitleKey(title)) ?? null
}
