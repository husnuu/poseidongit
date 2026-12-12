/**
 * PATCH  /api/admin/onboard/announcements/<id> { isActive?: boolean, endNow?: true }
 * DELETE /api/admin/onboard/announcements/<id>
 */
import { NextResponse } from 'next/server'
import { deleteAnnouncement, updateAnnouncement } from '@/lib/onboard/db'
import { NO_STORE, onboardErrorResponse, readJson, requireAdmin } from '@/lib/onboard/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const { id } = await params
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  try {
    const a = await updateAnnouncement(id, {
      ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
      ...(body.endNow === true ? { endsAt: new Date().toISOString() } : {}),
    })
    if (!a) return NextResponse.json({ error: 'Duyuru bulunamadı.' }, { status: 404 })
    return NextResponse.json({ announcement: a }, { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/announcements:patch')
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const { id } = await params
  try {
    await deleteAnnouncement(id)
    return NextResponse.json({ ok: true }, { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/announcements:delete')
  }
}
