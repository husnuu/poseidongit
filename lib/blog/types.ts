import type { PortableTextBlock } from '@portabletext/react'

/** Sayfaların okuduğu kapak (lib/blog/index.ts üretir). */
export type BlogCover = {
  asset?: { _ref?: string; _type?: string } | null
  url?: string | null
  metadata?: { lqip?: string; dimensions?: { width: number; height: number } } | null
  alt?: string | null
  /** Serbest lisanslı fotoğraflarda fotoğrafçı ve lisans (kapağın altında yazılır). */
  credit?: string | null
  creditUrl?: string | null
  license?: string | null
  licenseUrl?: string | null
}

export type BlogRecord = {
  _id: string
  title: string
  slug: string
  excerpt?: string
  content?: PortableTextBlock[]
  coverImage?: BlogCover | null
  author?: string
  authorName?: string
  publishDate?: string
  readTime?: string
  readingTime?: number | null
  category?: string
  tags?: string[]
  _createdAt?: string
  _updatedAt?: string
  translations?: unknown
  seo?: {
    metaTitle?: string | null
    metaDescription?: string | null
    ogImage?: { asset?: { _ref?: string } } | null
  } | null
}

/** Depodaki hazır yazı (lib/blog/posts). */
export type BuiltinPost = {
  slug: string
  title: string
  excerpt: string
  metaTitle?: string
  metaDescription?: string
  /** Fotoğraf anahtarı (photos.ts) */
  cover: string
  category: string
  tags: string[]
  /** Varsayılan: BLOG_AUTHOR */
  author?: string
  /** ISO tarih */
  publishedAt: string
  updatedAt?: string
  body: string
}
