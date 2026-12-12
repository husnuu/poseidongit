/**
 * GET /api/onboard/live?code=<konum kodu, isteğe bağlı> — portalın arada bir sorduğu canlı bilgi:
 * bugünün geçerli programı (gecikme / güne özel rota), duyurular, sipariş alımı ve tükenen ürünler.
 * Bağlantı koparsa portal son alınan programla saate göre ilerlemeye devam eder.
 */
import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { loadOnboardContent } from '@/lib/onboard/content'
import { buildLive, findLocation } from '@/lib/onboard/live'
import { NO_STORE, onboardErrorResponse } from '@/lib/onboard/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const limited = await rateLimitResponse(request, 'qrRead')
  if (limited) return limited
  const code = new URL(request.url).searchParams.get('code')
  try {
    const location = code ? await findLocation(code) : null
    if (code && !location) return NextResponse.json({ error: 'Bu QR kod geçerli değil.' }, { status: 404, headers: NO_STORE })
    const { content } = await loadOnboardContent()
    return NextResponse.json(await buildLive(content.standard, location), { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'onboard/live')
  }
}
