/**
 * GET /api/admin/qr-menu/orders?view=active|completed|cancelled|issues&date=YYYY-MM-DD
 *  active     aktif siparişler (ödemesi onaylı: yeni, hazırlanıyor, teslime hazır)
 *  completed  o gün teslim edilenler
 *  cancelled  o gün iptal edilenler + iadesi bekleyen tüm iptaller
 *  issues     ödeme sorunları: doğrulanamayan ödemeler, mükerrer çekimler
 * Yanıtta sekme rozetleri için sayılar da döner.
 */
import { NextResponse } from 'next/server'
import { qrAdminActor } from '@/lib/qrMenu/adminAuth'
import { countOrders, countPaymentAttempts, getOrder, listOrders, listPaymentAttempts } from '@/lib/qrMenu/db'
import { addDays, isDateStr } from '@/lib/qrMenu/reports'
import { todayStrIstanbul } from '@/lib/istanbulTime'
import { NO_STORE, qrErrorResponse } from '@/lib/qrMenu/http'
import type { QrOrder } from '@/lib/qrMenu/types'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  if (!(await qrAdminActor(request))) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const sp = new URL(request.url).searchParams
  const view = sp.get('view') ?? 'active'
  const dateParam = sp.get('date')
  const date = isDateStr(dateParam) ? dateParam : todayStrIstanbul()
  const dayFrom = `${date}T00:00:00+03:00`
  const dayTo = `${addDays(date, 1)}T00:00:00+03:00`
  try {
    let orders: QrOrder[] = []
    let duplicates: { oid: string; amount: number; createdAt: string; updatedAt: string; error: string | null; order: QrOrder | null }[] = []
    if (view === 'active') {
      orders = await listOrders({ statuses: ['new', 'preparing', 'ready'], paymentStatuses: ['paid'], order: 'paid_asc' })
    } else if (view === 'completed') {
      orders = (await listOrders({ statuses: ['delivered'], paymentStatuses: ['paid'], paidFrom: dayFrom, paidTo: dayTo, order: 'paid_desc', limit: 1000 }))
    } else if (view === 'cancelled') {
      const [ofDay, pending] = await Promise.all([
        listOrders({ statuses: ['cancelled'], paidFrom: dayFrom, paidTo: dayTo, order: 'paid_desc', limit: 500 }),
        listOrders({ statuses: ['cancelled'], refundStatuses: ['pending', 'failed'], order: 'paid_desc', limit: 500 }),
      ])
      const seen = new Set<string>()
      orders = [...pending, ...ofDay].filter((o) => (seen.has(o.id) ? false : (seen.add(o.id), true)))
    } else if (view === 'issues') {
      orders = await listOrders({ paymentStatuses: ['unverified'], order: 'created_desc', limit: 200 })
      const attempts = await listPaymentAttempts(['duplicate'], 100)
      duplicates = await Promise.all(
        attempts.map(async (a) => ({ oid: a.oid, amount: a.amount, createdAt: a.createdAt, updatedAt: a.updatedAt, error: a.error, order: await getOrder(a.orderId) })),
      )
    } else {
      return NextResponse.json({ error: 'Geçersiz görünüm.' }, { status: 400 })
    }
    const [activeCount, refundPendingCount, unverifiedCount, duplicateCount] = await Promise.all([
      countOrders({ statuses: ['new', 'preparing', 'ready'], paymentStatuses: ['paid'] }),
      countOrders({ statuses: ['cancelled'], refundStatuses: ['pending', 'failed'] }),
      countOrders({ paymentStatuses: ['unverified'] }),
      countPaymentAttempts(['duplicate']),
    ])
    return NextResponse.json(
      {
        view,
        date,
        orders,
        duplicates,
        counts: { active: activeCount, refundPending: refundPendingCount, issues: unverifiedCount + duplicateCount },
        serverTime: new Date().toISOString(),
      },
      { headers: NO_STORE },
    )
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/orders')
  }
}
