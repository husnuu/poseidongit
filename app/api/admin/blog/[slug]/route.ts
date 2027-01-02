/**
 * GET    /api/admin/blog/:slug — düzenlenecek yazı
 * PUT    /api/admin/blog/:slug — { ...alanlar, action: 'save' | 'publish' | 'unpublish' }
 * DELETE /api/admin/blog/:slug
 */
import { NextResponse } from 'next/server'
import { adminDeletePost, adminGetPost, adminSavePost, readFields, type SaveAction } from '@/lib/blog/admin'
import { blogChanged } from '@/lib/blog/afterSave'
import { NO_STORE, actorName, blogErrorResponse, readJson, requireAdmin } from '@/lib/blog/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Ctx = { params: Promise<{ slug: string }> }
const ACTIONS: SaveAction[] = ['save', 'publish', 'unpublish']

export async function GET(request: Request, { params }: Ctx) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  try {
    const post = await adminGetPost((await params).slug)
    if (!post) return NextResponse.json({ error: 'Yazı bulunamadı.' }, { status: 404 })
    return NextResponse.json({ post }, { headers: NO_STORE })
  } catch (e) {
    return blogErrorResponse(e, 'admin/blog/get')
  }
}

export async function PUT(request: Request, { params }: Ctx) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const body = await readJson(request)
  const action = body?.action as SaveAction
  if (!body || !ACTIONS.includes(action)) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  try {
    const { post, wasLive } = await adminSavePost((await params).slug, readFields(body), action, actorName(actor))
    if (wasLive || post.status === 'published') blogChanged(post.slug)
    return NextResponse.json({ post }, { headers: NO_STORE })
  } catch (e) {
    return blogErrorResponse(e, 'admin/blog/save')
  }
}

export async function DELETE(request: Request, { params }: Ctx) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  try {
    const { slug } = await params
    await adminDeletePost(slug, actorName(actor))
    blogChanged(slug)
    return NextResponse.json({ ok: true }, { headers: NO_STORE })
  } catch (e) {
    return blogErrorResponse(e, 'admin/blog/delete')
  }
}
