import { client } from '@/lib/sanity'
import { activeSocialItems, DEFAULT_SOCIAL_ITEMS, type SocialItem } from '@/lib/siteSocialDefaults'

/**
 * Footer'da gösterilen sosyal medya profilleri (Sanity → siteFooter.social) —
 * işletme şemasının sameAs listesi sayfada görünen bağlantılarla aynı olsun diye.
 * Studio'da yeni bir hesap eklenince şemaya da kendiliğinden girer; koddaki varsayılanlar (lib/siteSocialDefaults) da dahildir.
 */
export async function getFooterSocialProfileUrls(): Promise<string[]> {
  let items: SocialItem[] | null = null
  try {
    items = await client.fetch<SocialItem[] | null>(`*[_type == "siteFooter"][0].social.items[]{ platform, href, enabled }`)
  } catch {
    // Sanity'ye ulaşılamazsa yalnızca varsayılan hesaplar (ör. TikTok) şemaya girer.
    items = DEFAULT_SOCIAL_ITEMS.map((d) => ({ ...d }))
  }
  return activeSocialItems(items)
    .map((i) => (i.href ?? '').trim())
    .filter((h) => /^https?:\/\//i.test(h))
}
