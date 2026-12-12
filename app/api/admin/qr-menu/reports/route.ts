/**
 * GET /api/admin/qr-menu/reports?from=YYYY-MM-DD&to=YYYY-MM-DD&group=day|week|month[&format=xlsx]
 * QR menü satış raporu (yalnızca yönetim paneli hesapları). format=xlsx: Excel dosyası.
 */
import { NextResponse } from 'next/server'
import { qrAdminActor } from '@/lib/qrMenu/adminAuth'
import { addDays, buildReport, isDateStr, reportToXlsx, type ReportGroup } from '@/lib/qrMenu/reports'
import { todayStrIstanbul } from '@/lib/istanbulTime'
import { NO_STORE, qrErrorResponse } from '@/lib/qrMenu/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

export async function GET(request: Request) {
  if (!(await qrAdminActor(request))) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const sp = new URL(request.url).searchParams
  const today = todayStrIstanbul()
  const to = isDateStr(sp.get('to')) ? sp.get('to')! : today
  const from = isDateStr(sp.get('from')) ? sp.get('from')! : to
  if (from > to) return NextResponse.json({ error: 'Başlangıç tarihi bitişten sonra olamaz.' }, { status: 400 })
  if (from < addDays(to, -800)) return NextResponse.json({ error: 'Aralık en fazla 2 yıl olabilir.' }, { status: 400 })
  const g = sp.get('group')
  const group: ReportGroup = g === 'week' || g === 'month' ? g : 'day'
  try {
    const { report, orders } = await buildReport(from, to, group)
    if (sp.get('format') === 'xlsx') {
      const file = reportToXlsx(report, orders)
      return new NextResponse(new Uint8Array(file), {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="qr-menu-satis-${from}_${to}.xlsx"`,
          'Cache-Control': 'no-store',
        },
      })
    }
    return NextResponse.json({ report }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/reports')
  }
}
