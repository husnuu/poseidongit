import { after } from 'next/server'
import { revalidateTag } from 'next/cache'
import { localizedUrls, submitIndexNow } from '@/lib/seo/indexNow'
import { BLOG_TAG } from './constants'

/** Yayındaki içerik değişince: site sayfaları yenilenir, arama motorlarına haber verilir. */
export function blogChanged(slug: string) {
  revalidateTag(BLOG_TAG)
  after(() => submitIndexNow([...localizedUrls(`/blog/${slug}`), ...localizedUrls('/blog')]))
}
