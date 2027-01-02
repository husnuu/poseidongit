import { supabase } from '@/lib/supabase'
import { BLOG_AUTHOR } from './constants'
import type { BlogPhoto } from './photos'

/** Blog tabloları (docs/supabase-blog.sql): panelden yazılan ve haftalık otomatik yazılar. */

export const BLOG_BUCKET = 'blog-photos'

export class BlogSetupError extends Error {
  constructor() {
    super('Blog tabloları bulunamadı. docs/supabase-blog.sql dosyasını Supabase SQL Editor’de çalıştırın.')
  }
}

/** Aynı adreste (slug) ya da konuda yazı var. */
export class BlogConflictError extends Error {}

export type PostStatus = 'draft' | 'published' | 'deleted'
export type PostOrigin = 'panel' | 'auto'

export type StoredPost = {
  id: string
  slug: string
  title: string
  excerpt: string
  body: string
  cover: string | null
  category: string | null
  tags: string[]
  metaTitle: string | null
  metaDescription: string | null
  author: string
  status: PostStatus
  origin: PostOrigin
  topicKey: string | null
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  updatedBy: string | null
}

export type PostInput = Pick<
  StoredPost,
  'slug' | 'title' | 'excerpt' | 'body' | 'cover' | 'category' | 'tags' | 'metaTitle' | 'metaDescription' | 'author' | 'publishedAt' | 'updatedBy'
> & { status: PostStatus; origin?: PostOrigin; topicKey?: string | null }

type Row = Record<string, unknown>

function fail(context: string, error: { message?: string; code?: string } | null): never {
  const m = (error?.message ?? '').toLowerCase()
  if (/blog_posts|blog_photos/.test(m) && (m.includes('does not exist') || m.includes('could not find'))) throw new BlogSetupError()
  if (error?.code === '23505') throw new BlogConflictError('Bu adreste ya da konuda bir yazı zaten var.')
  throw new Error(`[blog/${context}] ${error?.message ?? 'bilinmeyen hata'}`)
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null)

function mapPost(r: Row): StoredPost {
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title ?? ''),
    excerpt: String(r.excerpt ?? ''),
    body: String(r.body ?? ''),
    cover: str(r.cover),
    category: str(r.category),
    tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === 'string') : [],
    metaTitle: str(r.meta_title),
    metaDescription: str(r.meta_description),
    author: str(r.author) ?? BLOG_AUTHOR,
    status: (str(r.status) ?? 'draft') as PostStatus,
    origin: r.origin === 'auto' ? 'auto' : 'panel',
    topicKey: str(r.topic_key),
    publishedAt: str(r.published_at),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    updatedBy: str(r.updated_by),
  }
}

/** Tüm yazılar (silinenler dahil): hangi adres ve konu kullanılmış, buradan bilinir. */
export async function listPosts(): Promise<StoredPost[]> {
  const { data, error } = await supabase.from('blog_posts').select('*').order('created_at', { ascending: false }).limit(1000)
  if (error) fail('list', error)
  return ((data ?? []) as Row[]).map(mapPost)
}

export async function getPostBySlug(slug: string): Promise<StoredPost | null> {
  const { data, error } = await supabase.from('blog_posts').select('*').eq('slug', slug).maybeSingle()
  if (error) fail('get', error)
  return data ? mapPost(data as Row) : null
}

function toRow(p: PostInput): Row {
  return {
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    body: p.body,
    cover: p.cover,
    category: p.category,
    tags: p.tags,
    meta_title: p.metaTitle,
    meta_description: p.metaDescription,
    author: p.author,
    status: p.status,
    published_at: p.publishedAt,
    updated_by: p.updatedBy,
    updated_at: new Date().toISOString(),
    ...(p.origin ? { origin: p.origin } : {}),
    ...(p.topicKey !== undefined ? { topic_key: p.topicKey } : {}),
  }
}

export async function insertPost(p: PostInput): Promise<StoredPost> {
  const { data, error } = await supabase.from('blog_posts').insert(toRow(p)).select('*').single()
  if (error) fail('insert', error)
  return mapPost(data as Row)
}

export async function updatePost(id: string, p: PostInput): Promise<StoredPost> {
  const { data, error } = await supabase.from('blog_posts').update(toRow(p)).eq('id', id).select('*').single()
  if (error) fail('update', error)
  return mapPost(data as Row)
}

export async function setPostStatus(id: string, status: PostStatus, by: string): Promise<void> {
  const { error } = await supabase
    .from('blog_posts')
    .update({ status, updated_by: by, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) fail('status', error)
}

// ── Fotoğraflar ─────────────────────────────────────────────────────────────────

export function blogPhotoUrl(path: string): string {
  return supabase.storage.from(BLOG_BUCKET).getPublicUrl(path).data.publicUrl
}

/** Panelden yüklenen fotoğraflar, en yeni önce: anahtar → fotoğraf. */
export async function listUploads(): Promise<Record<string, BlogPhoto>> {
  const { data, error } = await supabase.from('blog_photos').select('*').order('created_at', { ascending: false }).limit(1000)
  if (error) fail('photos', error)
  const out: Record<string, BlogPhoto> = {}
  for (const r of (data ?? []) as Row[]) {
    const alt = String(r.alt ?? '')
    out[String(r.key)] = { src: blogPhotoUrl(String(r.path)), width: Number(r.width), height: Number(r.height), alt, caption: alt }
  }
  return out
}

export async function saveUpload(input: { key: string; body: Buffer; width: number; height: number; alt: string; by: string }): Promise<BlogPhoto> {
  const path = `${input.key}.webp`
  const up = await supabase.storage.from(BLOG_BUCKET).upload(path, input.body, { contentType: 'image/webp', upsert: false, cacheControl: '31536000' })
  if (up.error) {
    if (/bucket not found/i.test(up.error.message)) throw new BlogSetupError()
    throw new Error(`[blog/photo] ${up.error.message}`)
  }
  const { error } = await supabase
    .from('blog_photos')
    .insert({ key: input.key, path, width: input.width, height: input.height, alt: input.alt, created_by: input.by })
  if (error) {
    await supabase.storage.from(BLOG_BUCKET).remove([path])
    fail('photo/save', error)
  }
  return { src: blogPhotoUrl(path), width: input.width, height: input.height, alt: input.alt, caption: input.alt }
}
