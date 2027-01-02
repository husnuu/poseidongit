import type { PortableTextBlock } from '@portabletext/react'
import { findPhoto, type BlogPhoto } from './photos'

/**
 * Yazı gövdesi için küçük bir biçim dili → Portable Text. Hem depodaki hazır
 * yazılar hem haftalık otomatik yazı bunu kullanır:
 *   ## Başlık · ### Alt başlık · "- " madde · "1. " numaralı madde
 *   > öneri kutusu · ![[foto-anahtari]] · **kalın** · [metin](/site-ici-adres)
 */

export type BlogImageBlock = {
  _type: 'image'
  _key: string
  asset?: { _type: 'reference'; _ref: string }
  /** Sanity'de olmayan (public/) fotoğraf */
  src?: string
  width?: number
  height?: number
  alt?: string
  caption?: string
  credit?: string
  creditUrl?: string
  license?: string
  licenseUrl?: string
}

export function photoFields(photo: BlogPhoto): Omit<BlogImageBlock, '_type' | '_key'> {
  return {
    ...(photo.asset ? { asset: { _type: 'reference' as const, _ref: photo.asset } } : {}),
    ...(photo.src ? { src: photo.src, width: photo.width, height: photo.height } : {}),
    alt: photo.alt,
    caption: photo.caption,
    ...(photo.credit
      ? {
          credit: photo.credit.author,
          creditUrl: photo.credit.sourceUrl,
          license: photo.credit.license,
          ...(photo.credit.licenseUrl ? { licenseUrl: photo.credit.licenseUrl } : {}),
        }
      : {}),
  }
}

type Span = { _type: 'span'; _key: string; text: string; marks: string[] }
type LinkDef = { _type: 'link'; _key: string; href: string }

/** Bağlantılar yalnızca site içi, http(s), e-posta ya da telefon olabilir. */
const SAFE_HREF = /^(\/(?!\/)|https?:\/\/|mailto:|tel:)/i

function inline(text: string, key: string): { children: Span[]; markDefs: LinkDef[] } {
  const children: Span[] = []
  const markDefs: LinkDef[] = []
  const push = (t: string, marks: string[]) => {
    if (t) children.push({ _type: 'span', _key: `${key}s${children.length}`, text: t, marks })
  }
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  for (let m = re.exec(text); m; m = re.exec(text)) {
    push(text.slice(last, m.index), [])
    if (m[1] != null) push(m[1], ['strong'])
    else if (!SAFE_HREF.test(m[3])) push(m[2], [])
    else {
      const def: LinkDef = { _type: 'link', _key: `${key}l${markDefs.length}`, href: m[3] }
      markDefs.push(def)
      push(m[2], [def._key])
    }
    last = m.index + m[0].length
  }
  push(text.slice(last), [])
  return { children, markDefs }
}

const IMAGE_RE = /^!\[\[([a-z0-9-]+)\]\]$/

/** Gövdede geçen fotoğraf anahtarları (sırasıyla). */
export function bodyPhotoKeys(body: string): string[] {
  return body.split('\n').flatMap((l) => l.trim().match(IMAGE_RE)?.[1] ?? [])
}

/** `uploads`: panelden yüklenen fotoğraflar (anahtar → fotoğraf). */
export function bodyToPortableText(body: string, uploads?: Record<string, BlogPhoto>): PortableTextBlock[] {
  const out: unknown[] = []
  body.split('\n').forEach((raw) => {
    const line = raw.trim()
    if (!line) return
    const key = `b${out.length}`
    const image = line.match(IMAGE_RE)
    if (image) {
      const photo = findPhoto(image[1], uploads)
      if (photo) out.push({ _type: 'image', _key: key, ...photoFields(photo) })
      return
    }
    const block = (text: string, style: string, list?: 'bullet' | 'number') =>
      out.push({ _type: 'block', _key: key, style, ...(list ? { listItem: list, level: 1 } : {}), ...inline(text, key) })
    let m: RegExpMatchArray | null
    if ((m = line.match(/^(#{2,3}) (.+)$/))) block(m[2], m[1].length === 2 ? 'h2' : 'h3')
    else if ((m = line.match(/^> ?(.+)$/))) block(m[1], 'blockquote')
    else if ((m = line.match(/^- (.+)$/))) block(m[1], 'normal', 'bullet')
    else if ((m = line.match(/^\d+\. (.+)$/))) block(m[1], 'normal', 'number')
    else block(line, 'normal')
  })
  return out as PortableTextBlock[]
}

export function wordCount(body: string): number {
  return body
    .replace(/!\[\[[^\]]*\]\]/g, ' ')
    .replace(/\]\([^)]*\)/g, ' ')
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length
}

/** Türkçe için dakikada yaklaşık 200 kelime. */
export function readingMinutes(body: string): number {
  return Math.max(1, Math.round(wordCount(body) / 200))
}
