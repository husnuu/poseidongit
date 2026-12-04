import { NextRequest, NextResponse } from 'next/server'
import { getAgentFromRequest } from '@/lib/staff/agentAuth'
import { buildDailyReport, fetchStaffBookings, isDateStr } from '@/lib/staff/dailyReport'
import { toStaffBookingView } from '@/lib/staff/bookingMoney'
import { todayStrIstanbul } from '@/lib/istanbulTime'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * GET /api/biletci/sales?date=YYYY-MM-DD — oturumdaki biletçinin o gün kestiği biletler
 * (satış tarihine göre) ve kasa özeti: nakit, kart, kapora, kalan, menü sayıları.
 */
export async function GET(request: NextRequest) {
  const agent = await getAgentFromRequest(request)
  if (!agent) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const raw = request.nextUrl.searchParams.get('date')
  const date = isDateStr(raw) ? raw : todayStrIstanbul()
  try {
    const rows = await fetchStaffBookings(
      date,
      'sale',
      agent.agentId ? { agentId: agent.agentId } : { agentEmail: agent.email }
    )
    const views = rows.map(toStaffBookingView)
    const report = buildDailyReport(date, 'sale', views)
    return NextResponse.json({
      agent: { name: agent.name, email: agent.email },
      date,
      totals: report.totals,
      sales: views.reverse(),
    })
  } catch (e) {
    console.error('GET /api/biletci/sales', e)
    return NextResponse.json({ error: 'Satışlar yüklenemedi.' }, { status: 500 })
  }
}
