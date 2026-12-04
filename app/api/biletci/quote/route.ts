import { NextRequest, NextResponse } from 'next/server'
import { authorizeAdminOrAgent } from '@/lib/adminAuthServer'
import { computeBookingPrices } from '@/lib/booking/computeBookingPrices'
import { isDateStr } from '@/lib/staff/dailyReport'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function count(v: string | null): number {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? Math.max(0, Math.min(200, Math.floor(n))) : 0
}

/**
 * GET /api/biletci/quote?tourId&date&classId&adult&child&infant
 * Biletçi formunda toplam tutarı sitedeki fiyattan önerir (biletçi değiştirebilir).
 */
export async function GET(request: NextRequest) {
  if (!(await authorizeAdminOrAgent(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const sp = request.nextUrl.searchParams
  const tourId = sp.get('tourId')?.trim() ?? ''
  const date = sp.get('date')?.trim() ?? ''
  const classId = sp.get('classId')?.trim() ?? ''
  const counts = { adult: count(sp.get('adult')), child: count(sp.get('child')), infant: count(sp.get('infant')) }
  if (!tourId || !isDateStr(date) || counts.adult + counts.child + counts.infant === 0) {
    return NextResponse.json({ totalPrice: 0, unitPrice: 0 })
  }
  const prices = await computeBookingPrices(tourId, date, classId || 'eco', counts, [], {}, {})
  return NextResponse.json({
    totalPrice: prices.totalPrice,
    unitPrice: prices.unitPrice,
    depositAmount: prices.depositAmount,
  })
}
