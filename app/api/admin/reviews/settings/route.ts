/** PUT /api/admin/reviews/settings — davet gönderimi, otomatik yayın, check-in şartı, Google işletme bağlantıları. */
import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { saveReviewSettings } from '@/lib/reviews/db'
import { GOOGLE_RATINGS_TAG } from '@/lib/reviews/public'
import type { GooglePlaceLink } from '@/lib/reviews/types'
import { NO_STORE, actorName, readJson, requireAdmin, reviewsErrorResponse } from '@/lib/reviews/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function PUT(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  const bool = (v: unknown) => (typeof v === 'boolean' ? v : undefined)
  try {
    const settings = await saveReviewSettings(
      {
        requestsEnabled: bool(body.requestsEnabled),
        autoPublish: bool(body.autoPublish),
        requireCheckin: bool(body.requireCheckin),
        googlePlaces: Array.isArray(body.googlePlaces) ? (body.googlePlaces as GooglePlaceLink[]) : undefined,
      },
      actorName(actor)
    )
    if (body.googlePlaces !== undefined) revalidateTag(GOOGLE_RATINGS_TAG)
    return NextResponse.json({ settings }, { headers: NO_STORE })
  } catch (e) {
    return reviewsErrorResponse(e, 'admin/reviews/settings')
  }
}
