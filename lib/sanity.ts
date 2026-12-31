import { createClient } from '@sanity/client'
import imageUrlBuilder from '@sanity/image-url'

export const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || '7q8277he',
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || 'production',
  apiVersion: process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2024-01-01',
  useCdn: true,
  token: process.env.SANITY_API_READ_TOKEN || undefined,
})

/** Sanity verisi kullanan önbellekli sayfaların ortak etiketi (bkz. app/api/revalidate). */
export const SANITY_CACHE_TAG = 'sanity'

/** Aylık API kotası dolunca `useCdn: false` sorgular reddedilir; CDN'in kotası ayrıdır. */
function isQuotaError(err: unknown): boolean {
  const e = err as { statusCode?: number; message?: string } | null
  return e?.statusCode === 402 || e?.statusCode === 429 || /plan_limit_reached/.test(e?.message ?? '')
}

/* Her sorguya `next.tags: ['sanity']` eklenir. Etiket önbellek davranışını
   DEĞİŞTİRMEZ (istek yine önbelleksiz gider); yalnızca o veriyle üretilen
   sayfalar etiketlenir. Webhook `revalidateTag('sanity')` ile sadece bu
   sayfaları yeniler — `revalidatePath('/', 'layout')` çeviri önbelleğini de
   siliyor, her yayından sonra tüm site baştan çevriliyordu. */
const fetchWithoutTag = client.fetch.bind(client) as (...args: unknown[]) => Promise<unknown>
client.fetch = ((query: string, params?: unknown, options?: { next?: { tags?: string[] } & Record<string, unknown> } & Record<string, unknown>) => {
  const tags = Array.from(new Set([...(options?.next?.tags ?? []), SANITY_CACHE_TAG]))
  const opts = { ...options, next: { ...options?.next, tags } }
  const request = fetchWithoutTag(query, params ?? {}, opts)
  if (options?.useCdn !== false) return request
  return request.catch((err: unknown) => {
    if (!isQuotaError(err)) throw err
    console.warn('[sanity] API kotası dolu, sorgu CDN üzerinden okunuyor')
    return fetchWithoutTag(query, params ?? {}, { ...opts, useCdn: true })
  })
}) as typeof client.fetch

const builder = imageUrlBuilder(client)

export function urlFor(source: Parameters<typeof builder.image>[0]) {
  return builder.image(source)
}

/** `urlFor` geçersiz veya eksik asset ile patlayabilir; RSC’de 500 önlemek için. */
export function safeSanityImageUrl(
  source: Parameters<typeof builder.image>[0] | null | undefined,
  pipe?: (b: ReturnType<typeof builder.image>) => ReturnType<typeof builder.image>,
): string | null {
  if (source == null) return null
  try {
    let b = builder.image(source)
    if (pipe) b = pipe(b)
    const u = b.url()
    return u?.trim() ? u : null
  } catch {
    return null
  }
}
