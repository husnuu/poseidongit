/** Menü sayfası ve bar menüsü popup'ının kullandığı ürün kartı verisi. */
export type MenuItemCard = {
  _id: string
  title: string
  category: string
  price: number
  description?: string | null
  inStock: boolean
  imageUrl: string | null
  imageAlt?: string | null
  /**
   * cover: fotoğraf, kutuyu doldurur (seçilmiş ürün fotoğrafları).
   * contain: ambalaj görseli, tamamı görünür (Sanity'deki beyaz zeminli ürün görselleri).
   */
  imageFit?: 'cover' | 'contain'
  /** Görsel yüklenirken arka plan rengi. */
  imageColor?: string | null
  lqip?: string | null
  /** "Öne çıkanlar" sırası; null ise şeritte gösterilmez. */
  featuredRank?: number | null
}
