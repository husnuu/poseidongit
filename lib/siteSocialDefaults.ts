/**
 * Sanity'de (siteFooter.social.items) hiç kaydı olmayan platformlar için varsayılan hesaplar.
 * Studio'da aynı platform eklenirse (pasif olsa bile) Studio'daki ayar geçerli olur; kod tarafı karışmaz.
 */
export type SocialItem = { platform?: string | null; href?: string | null; enabled?: boolean | null }

export const DEFAULT_SOCIAL_ITEMS: ReadonlyArray<{ platform: string; href: string }> = [
  { platform: 'tiktok', href: 'https://www.tiktok.com/@cesmeposeidon' },
]

/** Sanity listesi + eksik varsayılanlar; yalnızca açık ve bağlantısı olanlar döner. */
export function activeSocialItems<T extends SocialItem>(items: ReadonlyArray<T> | null | undefined): SocialItem[] {
  const list: SocialItem[] = [...(items ?? [])]
  const present = new Set(list.map((i) => (i?.platform ?? '').toLowerCase()).filter(Boolean))
  for (const d of DEFAULT_SOCIAL_ITEMS) {
    if (!present.has(d.platform)) list.push({ ...d, enabled: true })
  }
  return list.filter((i) => i?.enabled !== false && typeof i?.href === 'string' && i.href.trim().length > 0)
}
