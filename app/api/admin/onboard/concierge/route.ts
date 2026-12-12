/**
 * GET /api/admin/onboard/concierge?date=YYYY-MM-DD — o günün concierge talepleri (yönetim paneli).
 */
import { NextResponse } from 'next/server'
import { listConciergeRequests } from '@/lib/onboard/db'
import { istanbulDay } from '@/lib/onboard/tourState'
import { NO_STORE, isDay, onboardErrorResponse, requireAdmin } from '@/lib/onboard/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const date = new URL(request.url).searchParams.get('date') ?? istanbulDay()
  if (!isDay(date)) return NextResponse.json({ error: 'Tarih geçersiz.' }, { status: 400 })
  try {
    const requests = await listConciergeRequests({ day: date, limit: 500 })
    return NextResponse.json({ date, requests, serverTime: new Date().toISOString() }, { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/concierge')
  }
}
