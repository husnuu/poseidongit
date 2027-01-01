import { client, urlFor } from '@/lib/sanity'
import { tourImageAndPickupQuery } from '@/lib/queries'

type TourPhotoSource = { mainImage?: { asset?: { _ref?: string } } | null } | null | undefined

/** Biletin ve e-postanın üstündeki geniş tur fotoğrafı: 2x çözünürlük, JPG (her istemcide ve PDF'te açılır). */
export function tourHeroImageUrl(tour: TourPhotoSource): string | undefined {
  if (!tour?.mainImage?.asset) return undefined
  return urlFor(tour.mainImage.asset).width(1200).height(620).fit('crop').format('jpg').quality(78).url()
}

export async function fetchTourHeroImageUrl(tourId: string | null | undefined): Promise<string | undefined> {
  const id = tourId?.trim()
  if (!id) return undefined
  try {
    return tourHeroImageUrl(await client.fetch<TourPhotoSource>(tourImageAndPickupQuery, { tourId: id }))
  } catch {
    return undefined
  }
}
