/**
 * POST /api/admin/payment-links/quote — ödeme linki formu için tur seçenekleri
 * (sınıflar / tekneler / yemek) ve liste fiyatı. Kayıt oluşturmaz.
 */
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { authorizeAdmin } from '@/lib/adminAuthServer'
import { buildPaymentLinkQuote, loadTourForPaymentLink } from '@/lib/paymentLinks/quote'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const pax = z.coerce.number().int().min(0).max(500)

const bodySchema = z.object({
  tourId: z.string().trim().min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  classId: z.string().trim().max(100).optional(),
  boatKey: z.string().trim().max(100).optional(),
  counts: z.object({ adult: pax, child: pax, infant: pax }),
})

export async function POST(request: Request) {
  if (!(await authorizeAdmin(request))) {
    return NextResponse.json({ error: 'Yetkisiz erişim' }, { status: 401 })
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 })
  }
  const { tourId, date, classId, boatKey, counts } = parsed.data
  const tour = await loadTourForPaymentLink(tourId)
  if (!tour) return NextResponse.json({ error: 'Tur bulunamadı' }, { status: 404 })
  return NextResponse.json({ quote: buildPaymentLinkQuote(tour, { date: date || null, classId, boatKey, counts }) })
}
