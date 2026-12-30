/**
 * PATCH /api/admin/reviews/:id — yorumu yayımla/gizle, fotoğraf gizle/göster, adı düzelt, çeviriyi yenile.
 * Gövde: { status?, displayName?, photo?: { path, hidden }, retranslate?: true }
 */
import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { getReview, photoUrl, updateReview } from '@/lib/reviews/db'
import { translateAndSave } from '@/lib/reviews/sweep'
import { GUEST_REVIEWS_TAG } from '@/lib/reviews/public'
import type { ReviewStatus } from '@/lib/reviews/types'
import { NO_STORE, actorName, readJson, requireAdmin, reviewsErrorResponse } from '@/lib/reviews/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

const STATUSES: ReviewStatus[] = ['published', 'pending', 'hidden', 'private']

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const { id } = await params
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  try {
    const review = await getReview(id)
    if (!review) return NextResponse.json({ error: 'Yorum bulunamadı.' }, { status: 404 })
    const by = actorName(actor)
    let updated = review

    if (body.retranslate === true) {
      updated = await translateAndSave(review)
      if (!updated.translatedAt || updated.translationError) {
        return NextResponse.json({ error: `Çeviri yapılamadı${updated.translationError ? `: ${updated.translationError}` : '.'}` }, { status: 502 })
      }
    } else {
      const patch: Parameters<typeof updateReview>[1] = { moderatedBy: by }
      if (typeof body.status === 'string') {
        if (!STATUSES.includes(body.status as ReviewStatus)) return NextResponse.json({ error: 'Geçersiz durum.' }, { status: 400 })
        if (body.status === 'published' && !review.consentPublic) {
          return NextResponse.json({ error: 'Misafir yorumunun sitede gösterilmesine izin vermedi.' }, { status: 409 })
        }
        patch.status = body.status as ReviewStatus
      }
      if (typeof body.displayName === 'string') {
        const name = body.displayName.replace(/\s+/g, ' ').trim().slice(0, 60)
        if (!name) return NextResponse.json({ error: 'Ad boş olamaz.' }, { status: 400 })
        patch.displayName = name
      }
      const photo = body.photo as { path?: unknown; hidden?: unknown } | undefined
      if (photo && typeof photo.path === 'string') {
        if (!review.photos.some((p) => p.path === photo.path)) return NextResponse.json({ error: 'Fotoğraf bulunamadı.' }, { status: 404 })
        patch.photos = review.photos.map((p) => (p.path === photo.path ? { ...p, hidden: photo.hidden === true } : p))
      }
      updated = await updateReview(review.id, patch)
    }

    if (review.status === 'published' || updated.status === 'published') revalidateTag(GUEST_REVIEWS_TAG)
    return NextResponse.json(
      { review: { ...updated, photos: updated.photos.map((p) => ({ ...p, url: photoUrl(p.path), thumbUrl: photoUrl(p.thumbPath) })) } },
      { headers: NO_STORE }
    )
  } catch (e) {
    return reviewsErrorResponse(e, 'admin/reviews/patch')
  }
}
