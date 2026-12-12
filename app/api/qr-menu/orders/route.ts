/**
 * POST /api/qr-menu/orders — sepetten ödeme bekleyen sipariş oluşturur.
 * Body: { code, lines: [{ id, qty, note?, price? }], note?, locale, clientKey }
 * Fiyat ve stok sunucuda Sanity'nin güncel verisinden hesaplanır (price yalnızca
 * "fiyat değişti" uyarısı için karşılaştırılır). Personel bu siparişi ödeme onaylanınca görür.
 */
import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { createOrderFromCart } from '@/lib/qrMenu/orders'
import { toCustomerOrder } from '@/lib/qrMenu/db'
import { NO_STORE, qrErrorResponse, readJson } from '@/lib/qrMenu/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, 'qrOrder')
  if (limited) return limited
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  try {
    const result = await createOrderFromCart({
      code: typeof body.code === 'string' ? body.code : '',
      lines: body.lines,
      note: body.note,
      locale: body.locale === 'en' ? 'en' : 'tr',
      clientKey: body.clientKey,
    })
    return NextResponse.json(
      { orderId: result.orderId, token: result.token, priceChanged: result.priceChanged, order: toCustomerOrder(result.order) },
      { headers: NO_STORE },
    )
  } catch (e) {
    return qrErrorResponse(e, 'qr-menu/orders')
  }
}
