import { unstable_cache } from 'next/cache'
import { client, SANITY_CACHE_TAG } from '@/lib/sanity'
import { menuItemsQuery } from '@/lib/queries'
import { mapMenuItem, type MenuItemRaw } from '@/lib/menu/mapMenuItem'
import { translateText } from '@/lib/i18n/runtimeTranslate'
import type { MenuItemCard } from '@/lib/menu/types'

/**
 * QR menü ürünleri: mevcut /menu sayfasıyla aynı Sanity verisi (ürün, kategori, görsel,
 * açıklama, fiyat). Studio'da yapılan değişiklik webhook ile anında (revalidateTag 'sanity'),
 * webhook gelmezse en geç 60 sn içinde tüm QR menülere yansır.
 */

export type QrMenuLocale = 'tr' | 'en'

const cachedMenu = unstable_cache(
  async (locale: QrMenuLocale): Promise<MenuItemCard[]> => {
    const raw = await client.fetch<MenuItemRaw[]>(menuItemsQuery)
    return Promise.all((raw ?? []).map((r) => mapMenuItem(r, locale)))
  },
  ['qr-menu-items-v1'],
  { revalidate: 60, tags: [SANITY_CACHE_TAG] },
)

export async function getQrMenuCards(locale: QrMenuLocale): Promise<MenuItemCard[]> {
  try {
    return await cachedMenu(locale)
  } catch (e) {
    console.error('[qrMenu] menü okunamadı', e)
    return []
  }
}

/** Fiyat doğrulaması için: CDN ve önbellek YOK, Sanity'deki güncel değer. */
const freshClient = client.withConfig({ useCdn: false })

export type FreshMenuItem = { id: string; title: string; category: string; price: number; inStock: boolean }

export async function getFreshMenuItems(ids: string[]): Promise<Map<string, FreshMenuItem>> {
  const rows = await freshClient.fetch<
    { _id: string; title?: string; category?: string; price?: number; inStock?: boolean | null }[]
  >(`*[_type == "menuItem" && _id in $ids]{ _id, title, category, price, inStock }`, { ids }, { cache: 'no-store' })
  const map = new Map<string, FreshMenuItem>()
  for (const r of rows ?? []) {
    const price = Number(r.price)
    if (!r._id || !r.title || !r.category || !Number.isFinite(price) || price <= 0) continue
    map.set(r._id, { id: r._id, title: r.title, category: r.category, price, inStock: r.inStock !== false })
  }
  return map
}

/** Tüm ürünler (stok ekranı ve istasyon ayarı için; önbellekli Türkçe veri yeterli). */
export async function getQrMenuItemsTr(): Promise<MenuItemCard[]> {
  return getQrMenuCards('tr')
}

export async function displayTitle(title: string, locale: QrMenuLocale): Promise<string> {
  if (locale === 'tr') return title
  try {
    return (await translateText(title, locale)) || title
  } catch {
    return title
  }
}
