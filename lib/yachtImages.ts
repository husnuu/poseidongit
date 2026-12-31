import { safeSanityImageUrl } from '@/lib/sanity'
import type { PhotoGridImage } from '@/components/PhotoGrid'
import type { YachtGalleryImage, YachtRentalDocument } from '@/lib/yachtTypes'

export function buildYachtPhotoGridImages(yacht: YachtRentalDocument): PhotoGridImage[] {
  const main = yacht.mainImage?.asset ? [yacht.mainImage] : []
  const gallery = yacht.gallery ?? []
  const all = [...main, ...gallery].filter(
    (img): img is YachtGalleryImage => Boolean(img?.asset)
  )
  const out: PhotoGridImage[] = []
  for (const img of all) {
    const src = safeSanityImageUrl(img.asset!, (b) => b.width(1200))
    if (!src) continue
    out.push({
      src,
      blurDataURL: img.metadata?.lqip ?? null,
      alt: `${yacht.name} - Görsel ${out.length + 1}`,
    })
  }
  return out
}
