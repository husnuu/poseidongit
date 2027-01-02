import { urlFor } from '@/lib/sanity'
import type { BlogCover } from './types'

/** Kapak adresi: Sanity görseli kırpılır, depodaki görsel olduğu gibi döner (next/image küçültür). */
export function blogCoverUrl(cover: BlogCover | null | undefined, width: number, height: number): string | null {
  if (cover?.asset) return urlFor(cover.asset).width(width).height(height).auto('format').url()
  return cover?.url ?? null
}
