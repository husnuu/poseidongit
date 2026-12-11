import { safeSanityImageUrl } from '@/lib/sanity'
import type { SiteLocale } from '@/lib/i18n/config'
import { translateText } from '@/lib/i18n/runtimeTranslate'
import { curatedMenuPhoto, MENU_PHOTOS_CURATED_AT } from './menuProductPhotos'
import type { MenuItemCard } from './types'

/** `menuItemsQuery` (lib/queries.ts) satırı. */
export type MenuItemRaw = {
  _id: string
  title: string
  category: string
  price: number
  description?: string | null
  inStock?: boolean | null
  image?: {
    asset?: { _ref?: string; _type?: string }
    alt?: string | null
    createdAt?: string | null
    metadata?: { lqip?: string | null } | null
  } | null
}

const CURATED_AT_MS = Date.parse(MENU_PHOTOS_CURATED_AT)

/**
 * Sanity ürününü karta çevirir; /menu sayfası ve /api/menu-items aynı kuralı kullanır.
 *
 * Görsel önceliği:
 * 1. Studio'da MENU_PHOTOS_CURATED_AT sonrasında yüklenmiş görsel (editörün yeni seçimi),
 * 2. seçilmiş ürün fotoğrafı (lib/menu/menuProductPhotos.ts),
 * 3. Sanity'deki görsel (ambalaj fotoğrafı; kırpılmadan, tamamı görünecek şekilde).
 */
export async function mapMenuItem(raw: MenuItemRaw, locale: SiteLocale): Promise<MenuItemCard> {
  const [title, description] = await Promise.all([
    translateText(raw.title, locale),
    raw.description ? translateText(raw.description, locale) : Promise.resolve(raw.description ?? null),
  ])

  // Yalnızca genişlik: en ve boy birlikte verilirse URL oluşturucu görseli o orana kırpar (rect=),
  // ambalajın bir kısmı kesilirdi. Kutuda tamamı görünür (object-contain).
  const sanityUrl = safeSanityImageUrl(raw.image, (b) => b.width(600).fit('max').auto('format'))
  const uploadedAt = raw.image?.createdAt ? Date.parse(raw.image.createdAt) : NaN
  const sanityIsNewer = Boolean(sanityUrl) && Number.isFinite(uploadedAt) && uploadedAt >= CURATED_AT_MS
  const curated = sanityIsNewer ? null : curatedMenuPhoto(raw.title)

  return {
    _id: raw._id,
    title: title || raw.title,
    category: raw.category,
    price: raw.price,
    description,
    inStock: raw.inStock !== false,
    imageUrl: curated ? curated.src : sanityUrl,
    imageAlt: curated ? null : raw.image?.alt ?? null,
    imageFit: curated ? 'cover' : 'contain',
    imageColor: curated ? curated.color : null,
    lqip: curated ? null : raw.image?.metadata?.lqip ?? null,
    featuredRank: curated?.featuredRank ?? null,
  }
}
