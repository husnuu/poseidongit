import { randomBytes } from 'crypto'
import sharp from 'sharp'
import { slugify } from '@/lib/i18n/slugify'
import { BLOG_AUTHOR } from './constants'
import {
  BlogSetupError,
  getPostBySlug,
  insertPost,
  listPosts,
  listUploads,
  saveUpload,
  setPostStatus,
  updatePost,
  type PostInput,
  type StoredPost,
} from './db'
import { BUILTIN_PHOTOS, findPhoto, type BlogPhoto } from './photos'
import { BUILTIN_POSTS } from './posts'
import { bodyPhotoKeys, wordCount } from './richText'
import type { BuiltinPost } from './types'

/** Yönetim panelinin blog işlemleri (app/api/admin/blog). */

/** Panelde olduğu gibi gösterilecek hata. */
export class BlogInputError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message)
  }
}

export type AdminPostStatus = 'draft' | 'published'

/** Formdaki alanlar. */
export type AdminPostFields = {
  title: string
  slug: string
  excerpt: string
  body: string
  cover: string
  category: string
  tags: string[]
  metaTitle: string
  metaDescription: string
  author: string
}

export type AdminPost = AdminPostFields & {
  status: AdminPostStatus
  publishedAt: string | null
  updatedAt: string
  /** auto: haftalık otomatik yazı */
  origin: 'panel' | 'auto'
  /** Bir kez yayınlanan yazının adresi değişmez (Google'daki bağlantı kırılmasın). */
  slugLocked: boolean
}

export type AdminPostSummary = Pick<AdminPost, 'slug' | 'title' | 'category' | 'author' | 'status' | 'publishedAt' | 'updatedAt' | 'origin'> & {
  cover: BlogPhoto | null
  words: number
}

export type SaveAction = 'save' | 'publish' | 'unpublish'

function fromStored(p: StoredPost): AdminPost {
  return {
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    body: p.body,
    cover: p.cover ?? '',
    category: p.category ?? '',
    tags: p.tags,
    metaTitle: p.metaTitle ?? '',
    metaDescription: p.metaDescription ?? '',
    author: p.author,
    status: p.status === 'published' ? 'published' : 'draft',
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
    origin: p.origin,
    slugLocked: p.publishedAt !== null,
  }
}

function fromBuiltin(p: BuiltinPost): AdminPost {
  return {
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    body: p.body.trim(),
    cover: p.cover,
    category: p.category,
    tags: p.tags,
    metaTitle: p.metaTitle ?? '',
    metaDescription: p.metaDescription ?? '',
    author: p.author ?? BLOG_AUTHOR,
    status: 'published',
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt ?? p.publishedAt,
    origin: 'panel',
    slugLocked: true,
  }
}

const builtinBySlug = (slug: string) => BUILTIN_POSTS.find((p) => p.slug === slug)

export type AdminBlogList = { posts: AdminPostSummary[]; stored: StoredPost[]; uploads: Record<string, BlogPhoto>; setupRequired: boolean }

/** Tablolar henüz kurulmadıysa yalnızca hazır yazılar listelenir. */
export async function adminBlogList(): Promise<AdminBlogList> {
  let stored: StoredPost[] = []
  let uploads: Record<string, BlogPhoto> = {}
  let setupRequired = false
  try {
    ;[stored, uploads] = await Promise.all([listPosts(), listUploads()])
  } catch (e) {
    if (!(e instanceof BlogSetupError)) throw e
    setupRequired = true
  }
  const taken = new Set(stored.map((p) => p.slug))
  const posts = [
    ...stored.filter((p) => p.status !== 'deleted').map(fromStored),
    ...BUILTIN_POSTS.filter((p) => !taken.has(p.slug)).map(fromBuiltin),
  ]
    .sort((a, b) => Date.parse(b.publishedAt ?? b.updatedAt) - Date.parse(a.publishedAt ?? a.updatedAt))
    .map(({ slug, title, category, author, status, publishedAt, updatedAt, origin, cover, body }) => ({
      slug,
      title,
      category,
      author,
      status,
      publishedAt,
      updatedAt,
      origin,
      cover: findPhoto(cover, uploads),
      words: wordCount(body),
    }))
  return { posts, stored, uploads, setupRequired }
}

export async function adminGetPost(slug: string): Promise<AdminPost | null> {
  const stored = await getPostBySlug(slug).catch((e) => {
    if (e instanceof BlogSetupError) return null
    throw e
  })
  if (stored) return stored.status === 'deleted' ? null : fromStored(stored)
  const builtin = builtinBySlug(slug)
  return builtin ? fromBuiltin(builtin) : null
}

// ── Kaydetme ────────────────────────────────────────────────────────────────────

const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

export function readFields(raw: Record<string, unknown>): AdminPostFields {
  const body = typeof raw.body === 'string' ? raw.body.replace(/\r\n?/g, '\n').replace(/[^\S\n]+$/gm, '').trim() : ''
  if (body.length > 60_000) throw new BlogInputError('Yazı çok uzun (en fazla 60.000 karakter).')
  const title = line(raw.title, 200)
  if (!title) throw new BlogInputError('Başlık yazın.')
  const tags = Array.isArray(raw.tags) ? raw.tags.map((t) => line(t, 40)).filter(Boolean) : []
  return {
    title,
    slug: slugify(line(raw.slug, 200), 'tr', 80),
    excerpt: line(raw.excerpt, 400),
    body,
    cover: line(raw.cover, 80),
    category: line(raw.category, 60),
    tags: [...new Set(tags)].slice(0, 10),
    metaTitle: line(raw.metaTitle, 120),
    metaDescription: line(raw.metaDescription, 300),
    author: line(raw.author, 80) || BLOG_AUTHOR,
  }
}

function assertPublishable(f: AdminPostFields, uploads: Record<string, BlogPhoto>) {
  const missing = [
    !f.excerpt && 'kısa özet',
    wordCount(f.body) < 50 && 'en az 50 kelimelik yazı',
    !findPhoto(f.cover, uploads) && 'kapak fotoğrafı',
  ].filter(Boolean)
  if (missing.length) throw new BlogInputError(`Yayınlamak için eksik: ${missing.join(', ')}.`)
  const unknown = bodyPhotoKeys(f.body).filter((k) => !findPhoto(k, uploads))
  if (unknown.length) throw new BlogInputError(`Yazıda bulunamayan fotoğraf var: ${unknown.join(', ')}. Satırı silip fotoğrafı yeniden ekleyin.`)
}

/** Kullanılmayan bir adres bulur: "cesme-gezisi", doluysa "cesme-gezisi-2". */
function freeSlug(wanted: string, taken: Set<string>): string {
  const base = wanted || 'yazi'
  let slug = base
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
  return slug
}

/** @param slug düzenlenen yazının adresi; yeni yazıda null */
export async function adminSavePost(slug: string | null, fields: AdminPostFields, action: SaveAction, by: string): Promise<{ post: AdminPost; wasLive: boolean }> {
  const [all, uploads] = await Promise.all([listPosts(), listUploads()])
  const stored = slug ? all.find((p) => p.slug === slug && p.status !== 'deleted') : undefined
  const builtin = slug && !all.some((p) => p.slug === slug) ? builtinBySlug(slug) : undefined
  if (slug && !stored && !builtin) throw new BlogInputError('Yazı bulunamadı. Silinmiş olabilir.', 404)

  const current: AdminPost | null = stored ? fromStored(stored) : builtin ? fromBuiltin(builtin) : null
  const status: AdminPostStatus = action === 'publish' ? 'published' : action === 'unpublish' ? 'draft' : (current?.status ?? 'draft')
  if (status === 'published') assertPublishable(fields, uploads)

  let nextSlug = current?.slug ?? ''
  if (!current?.slugLocked) {
    const taken = new Set([...all.filter((p) => p !== stored).map((p) => p.slug), ...BUILTIN_POSTS.map((p) => p.slug)])
    nextSlug = freeSlug(fields.slug || slugify(fields.title, 'tr', 80), taken)
  }

  const input: PostInput = {
    slug: nextSlug,
    title: fields.title,
    excerpt: fields.excerpt,
    body: fields.body,
    cover: fields.cover || null,
    category: fields.category || null,
    tags: fields.tags,
    metaTitle: fields.metaTitle || null,
    metaDescription: fields.metaDescription || null,
    author: fields.author,
    status,
    publishedAt: current?.publishedAt ?? (status === 'published' ? new Date().toISOString() : null),
    updatedBy: by,
  }
  const saved = stored ? await updatePost(stored.id, input) : await insertPost(input)
  return { post: fromStored(saved), wasLive: current?.status === 'published' }
}

export async function adminDeletePost(slug: string, by: string): Promise<void> {
  const stored = await getPostBySlug(slug)
  if (stored) return setPostStatus(stored.id, 'deleted', by)
  const builtin = builtinBySlug(slug)
  if (!builtin) throw new BlogInputError('Yazı bulunamadı.', 404)
  const p = fromBuiltin(builtin)
  // Hazır yazı site kodunda durur; "silindi" satırı onu siteden ve panelden gizler.
  await insertPost({ ...p, cover: p.cover || null, category: p.category || null, metaTitle: p.metaTitle || null, metaDescription: p.metaDescription || null, status: 'deleted', updatedBy: by })
}

// ── Fotoğraf ────────────────────────────────────────────────────────────────────

export type AdminPhoto = BlogPhoto & { key: string; uploaded: boolean }

export function photoLibrary(uploads: Record<string, BlogPhoto>): AdminPhoto[] {
  return [
    ...Object.entries(uploads).map(([key, p]) => ({ ...p, key, uploaded: true })),
    ...Object.entries(BUILTIN_PHOTOS).map(([key, p]) => ({ ...p, key, uploaded: false })),
  ]
}

export async function adminUploadPhoto(file: File, altRaw: unknown, by: string): Promise<AdminPhoto> {
  const alt = line(altRaw, 200)
  if (alt.length < 3) throw new BlogInputError('Fotoğrafta ne göründüğünü kısaca yazın.')
  if (file.size > 8 * 1024 * 1024) throw new BlogInputError('Fotoğraf çok büyük (en fazla 8 MB).')
  let out: { data: Buffer; info: { width: number; height: number } }
  try {
    // rotate(): telefonun yön bilgisini uygular; çıktıya konum dahil meta veri yazılmaz.
    out = await sharp(Buffer.from(await file.arrayBuffer()), { failOn: 'error', limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true })
  } catch {
    throw new BlogInputError('Fotoğraf açılamadı. Başka bir dosya deneyin.', 422)
  }
  const key = `${slugify(alt, 'tr', 40) || 'foto'}-${randomBytes(4).toString('hex')}`
  const photo = await saveUpload({ key, body: out.data, width: out.info.width, height: out.info.height, alt, by })
  return { ...photo, key, uploaded: true }
}
