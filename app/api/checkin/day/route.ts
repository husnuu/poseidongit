import { NextRequest, NextResponse } from 'next/server'
import { getCheckinFromRequest } from '@/lib/staff/checkinSession'
import { getDailyReport, isDateStr } from '@/lib/staff/dailyReport'
import { todayStrIstanbul } from '@/lib/istanbulTime'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * GET /api/checkin/day?date=YYYY-MM-DD&basis=tour|sale
 * Günün yolcu listesi + gün sonu raporu (web / biletçi cirosu, biletçi bazında menü sayıları).
 * Check-in görevlisi ve admin erişebilir.
 */
export async function GET(request: NextRequest) {
  const who = await getCheckinFromRequest(request)
  if (!who) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const sp = request.nextUrl.searchParams
  const raw = sp.get('date')
  const date = isDateStr(raw) ? raw : todayStrIstanbul()
  const basis = sp.get('basis') === 'sale' ? 'sale' : 'tour'
  try {
    const { report, bookings } = await getDailyReport(date, basis)
    return NextResponse.json({ date, basis, today: todayStrIstanbul(), report, bookings })
  } catch (e) {
    console.error('GET /api/checkin/day', e)
    return NextResponse.json({ error: 'Liste yüklenemedi.' }, { status: 500 })
  }
}
