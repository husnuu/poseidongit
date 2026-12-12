/** GET /api/admin/onboard/feedback?from=YYYY-MM-DD&to=YYYY-MM-DD — misafir değerlendirmeleri ve özet. */
import { NextResponse } from 'next/server'
import { listFeedback } from '@/lib/onboard/db'
import { istanbulDay } from '@/lib/onboard/tourState'
import { NO_STORE, isDay, onboardErrorResponse, requireAdmin } from '@/lib/onboard/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const sp = new URL(request.url).searchParams
  const to = sp.get('to') ?? istanbulDay()
  const from = sp.get('from') ?? istanbulDay(Date.now() - 29 * 86_400_000)
  if (!isDay(from) || !isDay(to) || from > to) return NextResponse.json({ error: 'Tarih aralığı geçersiz.' }, { status: 400 })
  try {
    const entries = await listFeedback({ from, to, limit: 1000 })
    const dist = [1, 2, 3, 4, 5].map((n) => entries.filter((e) => e.rating === n).length)
    const avg = entries.length ? entries.reduce((s, e) => s + e.rating, 0) / entries.length : null
    return NextResponse.json({ from, to, entries, summary: { count: entries.length, average: avg, distribution: dist } }, { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/feedback')
  }
}
