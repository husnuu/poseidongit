/**
 * GET /api/admin/onboard/stats?from=YYYY-MM-DD&to=YYYY-MM-DD — portal kullanımı (açılış, bölüm
 * görüntüleme, Wi-Fi kopyalama, değerlendirme bağlantıları, tanıtım kartları) ve concierge özeti.
 */
import { NextResponse } from 'next/server'
import { conciergeCountsRange, statsRange } from '@/lib/onboard/db'
import { istanbulDay } from '@/lib/onboard/tourState'
import { NO_STORE, isDay, onboardErrorResponse, requireAdmin } from '@/lib/onboard/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const sp = new URL(request.url).searchParams
  const to = sp.get('to') ?? istanbulDay()
  const from = sp.get('from') ?? istanbulDay(Date.now() - 6 * 86_400_000)
  if (!isDay(from) || !isDay(to) || from > to) return NextResponse.json({ error: 'Tarih aralığı geçersiz.' }, { status: 400 })
  try {
    const [rows, concierge] = await Promise.all([statsRange(from, to), conciergeCountsRange(from, to)])
    const totals: Record<string, number> = {}
    const byDay: Record<string, Record<string, number>> = {}
    for (const r of rows) {
      totals[r.metric] = (totals[r.metric] ?? 0) + r.count
      ;(byDay[r.day] ??= {})[r.metric] = r.count
    }
    const done = concierge.filter((c) => c.status === 'done' && c.doneAt)
    const responseMins = concierge
      .filter((c) => c.acceptedAt)
      .map((c) => (Date.parse(c.acceptedAt!) - Date.parse(c.createdAt)) / 60_000)
      .filter((m) => m >= 0)
      .sort((a, b) => a - b)
    const byService: Record<string, number> = {}
    for (const c of concierge) byService[c.service] = (byService[c.service] ?? 0) + 1
    return NextResponse.json(
      {
        from,
        to,
        totals,
        byDay,
        concierge: {
          total: concierge.length,
          done: done.length,
          cancelled: concierge.filter((c) => c.status === 'cancelled').length,
          open: concierge.filter((c) => ['new', 'accepted', 'in_progress'].includes(c.status)).length,
          medianResponseMin: responseMins.length ? Math.round(responseMins[Math.floor(responseMins.length / 2)] * 10) / 10 : null,
          byService,
        },
      },
      { headers: NO_STORE },
    )
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/stats')
  }
}
