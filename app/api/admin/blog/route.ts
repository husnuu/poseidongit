/**
 * GET  /api/admin/blog — yazı listesi, fotoğraf arşivi, bağlantı önerileri ve haftalık yazı durumu.
 * POST /api/admin/blog — yeni yazı. Gövde: { ...alanlar, action: 'save' | 'publish' }
 */
import { NextResponse } from 'next/server'
import { client } from '@/lib/sanity'
import { adminBlogList, adminSavePost, photoLibrary, readFields } from '@/lib/blog/admin'
import { blogChanged } from '@/lib/blog/afterSave'
import { NO_STORE, actorName, blogErrorResponse, readJson, requireAdmin } from '@/lib/blog/adminHttp'
import { missingBlogConfig, nextAutoPostAt } from '@/lib/blog/autopilot'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  try {
    const [{ posts, stored, uploads, setupRequired }, pages] = await Promise.all([
      adminBlogList(),
      client
        .fetch<{ type: string; title: string; slug: string }[]>(
          `*[_type in ["tour", "cove", "ferryRoute"] && defined(title) && defined(slug.current) && !(_id in path("drafts.**"))]|order(title asc){"type": _type, title, "slug": slug.current}`
        )
        .catch(() => []),
    ])
    const linksTo = (type: string, base: string) =>
      pages.filter((p) => p.type === type).map((p) => ({ href: `${base}/${p.slug}`, label: p.title.trim() }))
    const reason = missingBlogConfig() ?? (process.env.CRON_SECRET?.trim() ? null : 'CRON_SECRET tanımlı değil')
    return NextResponse.json(
      {
        setupRequired,
        posts,
        photos: photoLibrary(uploads),
        links: [
          { href: '/turlar', label: 'Tüm turlar' },
          ...linksTo('tour', '/tur'),
          { href: '/koylar', label: 'Koylar' },
          ...linksTo('cove', '/koylar'),
          { href: '/yat-kiralama', label: 'Yat kiralama' },
          { href: '/feribot', label: 'Feribot' },
          ...linksTo('ferryRoute', '/feribot'),
          { href: '/contact', label: 'İletişim' },
          ...posts.filter((p) => p.status === 'published').map((p) => ({ href: `/blog/${p.slug}`, label: `Blog: ${p.title}` })),
        ],
        auto: { enabled: !reason && !setupRequired, reason, nextAt: nextAutoPostAt(stored).toISOString() },
      },
      { headers: NO_STORE }
    )
  } catch (e) {
    return blogErrorResponse(e, 'admin/blog')
  }
}

export async function POST(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  try {
    const { post } = await adminSavePost(null, readFields(body), body.action === 'publish' ? 'publish' : 'save', actorName(actor))
    if (post.status === 'published') blogChanged(post.slug)
    return NextResponse.json({ post }, { status: 201, headers: NO_STORE })
  } catch (e) {
    return blogErrorResponse(e, 'admin/blog/create')
  }
}
