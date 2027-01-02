import { unstable_cache } from 'next/cache'
import { BLOG_AUTHOR, BLOG_TAG } from './constants'
import type { StoredPost } from './db'
import { findPhoto, type BlogPhoto } from './photos'
import { BUILTIN_POSTS } from './posts'
import { bodyToPortableText, readingMinutes } from './richText'
import type { BlogCover, BlogRecord, BuiltinPost } from './types'

/**
 * Sitedeki blog yazıları: yönetim panelindekiler (Supabase, lib/blog/db.ts) ve
 * site koduyla gelen hazır yazılar (lib/blog/posts). Hazır bir yazı panelde
 * düzenlenir, yayından kaldırılır ya da silinirse veritabanındaki satır geçerlidir.
 */

export { BLOG_AUTHOR } from './constants'

type ListedPost = Omit<BlogRecord, 'content'>
type StoredList = { published: ListedPost[]; /** Veritabanında satırı olan tüm adresler */ slugs: string[] }

export function coverFromPhoto(photo: BlogPhoto | null): BlogCover | null {
  if (!photo) return null
  return {
    ...(photo.asset ? { asset: { _type: 'reference', _ref: photo.asset } } : { url: photo.src }),
    alt: photo.alt,
    credit: photo.credit?.author,
    creditUrl: photo.credit?.sourceUrl,
    license: photo.credit?.license,
    licenseUrl: photo.credit?.licenseUrl,
  }
}

function storedToRecord(p: StoredPost, uploads: Record<string, BlogPhoto>): ListedPost {
  return {
    _id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    coverImage: coverFromPhoto(findPhoto(p.cover, uploads)),
    author: p.author,
    authorName: p.author,
    publishDate: p.publishedAt ?? p.createdAt,
    readingTime: readingMinutes(p.body),
    category: p.category ?? undefined,
    tags: p.tags,
    seo: { metaTitle: p.metaTitle, metaDescription: p.metaDescription },
    _createdAt: p.createdAt,
    _updatedAt: p.updatedAt,
  }
}

function builtinToRecord(p: BuiltinPost): ListedPost {
  const author = p.author ?? BLOG_AUTHOR
  return {
    _id: `hazir-${p.slug}`,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    coverImage: coverFromPhoto(findPhoto(p.cover)),
    author,
    authorName: author,
    publishDate: p.publishedAt,
    readingTime: readingMinutes(p.body),
    category: p.category,
    tags: p.tags,
    seo: { metaTitle: p.metaTitle, metaDescription: p.metaDescription },
    _createdAt: p.publishedAt,
    _updatedAt: p.updatedAt ?? p.publishedAt,
  }
}

const EMPTY: StoredList = { published: [], slugs: [] }

/** Supabase tanımlı değilse ya da tablolar kurulmadıysa blog yalnızca hazır yazılarla çalışır. */
const isSetupProblem = (e: unknown) => e instanceof Error && (e.constructor.name === 'BlogSetupError' || /^Blog tabloları bulunamadı|^Missing (NEXT_PUBLIC_)?SUPABASE/.test(e.message))

const loadStoredList = unstable_cache(
  async (): Promise<StoredList> => {
    try {
      const db = await import('./db')
      const [posts, uploads] = await Promise.all([db.listPosts(), db.listUploads()])
      return {
        published: posts.filter((p) => p.status === 'published').map((p) => storedToRecord(p, uploads)),
        slugs: posts.map((p) => p.slug),
      }
    } catch (e) {
      if (isSetupProblem(e)) return EMPTY
      // Geçici hata önbelleğe yazılmaz; son iyi liste kullanılmaya devam eder.
      throw e
    }
  },
  ['blog-list-v1'],
  { revalidate: 600, tags: [BLOG_TAG] }
)

const loadStoredBody = unstable_cache(
  async (slug: string): Promise<{ body: string; uploads: Record<string, BlogPhoto> } | null> => {
    const db = await import('./db')
    const [post, uploads] = await Promise.all([db.getPostBySlug(slug), db.listUploads()])
    return post ? { body: post.body, uploads } : null
  },
  ['blog-body-v1'],
  { revalidate: 600, tags: [BLOG_TAG] }
)

const lastGood = new Map<string, unknown>()

/**
 * Yazı kaydedilince önbellek boşalır; tam o anda veritabanı kesilirse sayfa hata
 * vermesin: bir kez daha denenir, yine olmazsa bu sunucunun son okuduğu hal döner.
 */
async function steady<T>(key: string, load: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const value = await load()
      lastGood.set(key, value)
      return value
    } catch (e) {
      if (attempt === 1) {
        await new Promise((resolve) => setTimeout(resolve, 300))
        continue
      }
      if (!lastGood.has(key)) throw e
      console.warn(`[blog] ${key} okunamadı, son iyi hali gösteriliyor:`, e instanceof Error ? e.message : e)
      return lastGood.get(key) as T
    }
  }
}

async function storedList(): Promise<StoredList> {
  try {
    return await steady('liste', loadStoredList)
  } catch (e) {
    // Yayın sırasında veritabanına ulaşılamazsa build durmasın; sayfalar birkaç dakika sonra yenilenir.
    // Çalışan sitede hata yukarı gider: Next.js sayfanın son iyi halini göstermeyi sürdürür.
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw e
    console.warn('[blog] panel yazıları okunamadı:', e instanceof Error ? e.message : e)
    return EMPTY
  }
}

const time = (p: ListedPost) => Date.parse(p.publishDate ?? '') || 0

/** Yayındaki tüm yazılar, en yeni önce (gövdesiz). */
export async function getBlogPosts(): Promise<BlogRecord[]> {
  const stored = await storedList()
  const taken = new Set(stored.slugs)
  const builtin = BUILTIN_POSTS.filter((p) => !taken.has(p.slug)).map(builtinToRecord)
  return [...stored.published, ...builtin].sort((a, b) => time(b) - time(a))
}

export async function getBlogPost(slug: string): Promise<BlogRecord | null> {
  const stored = await storedList()
  const listed = stored.published.find((p) => p.slug === slug)
  if (listed) {
    const full = await steady(slug, () => loadStoredBody(slug))
    return full ? { ...listed, content: bodyToPortableText(full.body, full.uploads) } : null
  }
  if (stored.slugs.includes(slug)) return null
  const builtin = BUILTIN_POSTS.find((p) => p.slug === slug)
  return builtin ? { ...builtinToRecord(builtin), content: bodyToPortableText(builtin.body) } : null
}
