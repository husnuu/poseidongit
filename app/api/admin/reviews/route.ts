/** GET /api/admin/reviews — misafir yorumları, davetler, ayarlar ve Google puanları (yönetim paneli). */
import { NextResponse } from 'next/server'
import { client } from '@/lib/sanity'
import { getReviewSettings, listGoogleStats, listRequests, listReviews, photoUrl } from '@/lib/reviews/db'
import { googleApiKey } from '@/lib/reviews/google'
import { isTranslationConfigured } from '@/lib/reviews/translate'
import { NO_STORE, requireAdmin, reviewsErrorResponse } from '@/lib/reviews/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const days = Math.min(400, Math.max(1, Number(new URL(request.url).searchParams.get('days')) || 90))
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  try {
    const [settings, reviews, requests, google, tours] = await Promise.all([
      getReviewSettings(),
      listReviews({ since, limit: 500 }),
      listRequests({ since, limit: 2000 }),
      listGoogleStats(),
      client
        .fetch<{ _id: string; title: string }[]>(`*[_type == "tour" && !(_id in path("drafts.**"))]|order(title asc){_id, title}`)
        .catch(() => []),
    ])
    const sent = requests.filter((r) => r.status === 'sent')
    const rated = reviews.length
    const avg = rated ? reviews.reduce((s, r) => s + r.rating, 0) / rated : null
    return NextResponse.json(
      {
        days,
        settings,
        tours,
        googleConfigured: Boolean(googleApiKey()),
        translationConfigured: isTranslationConfigured(),
        cronConfigured: Boolean(process.env.CRON_SECRET?.trim()),
        emailConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
        google,
        stats: {
          invited: sent.length,
          opened: sent.filter((r) => r.openedAt).length,
          failed: requests.filter((r) => r.status === 'failed').length,
          reviews: rated,
          published: reviews.filter((r) => r.status === 'published').length,
          pending: reviews.filter((r) => r.status === 'pending').length,
          photos: reviews.reduce((s, r) => s + r.photos.filter((p) => !p.hidden).length, 0),
          average: avg,
        },
        reviews: reviews.map((r) => ({
          ...r,
          photos: r.photos.map((p) => ({ ...p, url: photoUrl(p.path), thumbUrl: photoUrl(p.thumbPath) })),
        })),
        requests: requests.slice(0, 150).map((r) => ({ ...r, token: undefined })),
      },
      { headers: NO_STORE }
    )
  } catch (e) {
    return reviewsErrorResponse(e, 'admin/reviews')
  }
}
