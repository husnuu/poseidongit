/**
 * GET /api/onboard/ops/concierge — servis ekranının canlı concierge listesi: açık talepler
 * ve son 30 dakikada kapananlar. Servis personeli ve yöneticiler görür.
 */
import { NextResponse } from 'next/server'
import { getQrOpsFromRequest } from '@/lib/qrMenu/opsSession'
import { listConciergeRequests, OPEN_STATUSES } from '@/lib/onboard/db'
import { NO_STORE, onboardErrorResponse } from '@/lib/onboard/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const me = await getQrOpsFromRequest(request)
  if (!me) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 })
  if (me.role !== 'service' && me.role !== 'manager') return NextResponse.json({ error: 'Bu ekran için yetkiniz yok.' }, { status: 403 })
  try {
    const since = new Date(Date.now() - 30 * 60_000).toISOString()
    const [open, closed] = await Promise.all([
      listConciergeRequests({ statuses: OPEN_STATUSES, limit: 300 }),
      listConciergeRequests({ statuses: ['done', 'cancelled'], limit: 40 }),
    ])
    return NextResponse.json(
      {
        requests: open.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        recentClosed: closed.filter((r) => (r.doneAt ?? r.cancelledAt ?? '') >= since),
        serverTime: new Date().toISOString(),
      },
      { headers: NO_STORE },
    )
  } catch (e) {
    return onboardErrorResponse(e, 'onboard/ops/concierge')
  }
}
