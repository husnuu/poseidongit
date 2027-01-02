/** POST /api/admin/blog/photos — fotoğraf yükler (multipart: photo, alt). */
import { NextResponse } from 'next/server'
import { adminUploadPhoto } from '@/lib/blog/admin'
import { NO_STORE, actorName, blogErrorResponse, requireAdmin } from '@/lib/blog/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const form = await request.formData().catch(() => null)
  const file = form?.get('photo')
  if (!form || typeof file !== 'object' || file === null || file.size === 0) return NextResponse.json({ error: 'Fotoğraf seçin.' }, { status: 400 })
  try {
    return NextResponse.json({ photo: await adminUploadPhoto(file, form.get('alt'), actorName(actor)) }, { status: 201, headers: NO_STORE })
  } catch (e) {
    return blogErrorResponse(e, 'admin/blog/photo')
  }
}
