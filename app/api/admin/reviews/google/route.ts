/**
 * GET  /api/admin/reviews/google?q=… — Google'da işletme ara (Place ID bulmak için).
 * POST /api/admin/reviews/google        — bağlı işletmelerin puanını şimdi güncelle.
 */
import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { googleApiKey, refreshGoogleStats, searchPlaces } from '@/lib/reviews/google'
import { listGoogleStats } from '@/lib/reviews/db'
import { GOOGLE_RATINGS_TAG } from '@/lib/reviews/public'
import { NO_STORE, requireAdmin, reviewsErrorResponse } from '@/lib/reviews/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

export async function GET(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  if (!googleApiKey()) return NextResponse.json({ error: 'GOOGLE_PLACES_API_KEY tanımlı değil.' }, { status: 503 })
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 120)
  if (q.length < 3) return NextResponse.json({ error: 'En az 3 karakter yazın.' }, { status: 400 })
  try {
    return NextResponse.json({ places: await searchPlaces(q) }, { headers: NO_STORE })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Google araması başarısız.' }, { status: 502 })
  }
}

export async function POST(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  try {
    const summary = await refreshGoogleStats()
    if (summary.updated > 0) revalidateTag(GOOGLE_RATINGS_TAG)
    return NextResponse.json({ summary, google: await listGoogleStats() }, { headers: NO_STORE })
  } catch (e) {
    return reviewsErrorResponse(e, 'admin/reviews/google')
  }
}
