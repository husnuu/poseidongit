/**
 * GET /api/qr-menu/state?code=<konum kodu> — menü açıkken arada bir sorulur:
 * sipariş alımı açık mı, hangi ürünler şu anda tükendi. Personel bir ürünü kapatınca
 * açık menülerde de "Tükendi" görünür.
 */
import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { getLocationByCode, getSoldOutIds } from '@/lib/qrMenu/db'
import { orderingState } from '@/lib/qrMenu/orders'
import { NO_STORE, qrErrorResponse } from '@/lib/qrMenu/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const limited = await rateLimitResponse(request, 'qrRead')
  if (limited) return limited
  const code = new URL(request.url).searchParams.get('code') ?? ''
  try {
    const location = await getLocationByCode(code)
    if (!location || !location.isActive) return NextResponse.json({ error: 'Bu QR kod geçerli değil.' }, { status: 404 })
    const [state, soldOut] = await Promise.all([orderingState(location), getSoldOutIds()])
    return NextResponse.json({ open: state.open, message: state.message, soldOut: Array.from(soldOut) }, { headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'qr-menu/state')
  }
}
