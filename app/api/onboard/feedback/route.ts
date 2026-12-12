/**
 * POST /api/onboard/feedback { code?, rating (1–5), comment?, clientKey, locale }
 * Puan ne olursa olsun yanıt aynıdır; Google / Tripadvisor bağlantıları herkese aynı gösterilir.
 */
import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { cleanText } from '@/lib/qrMenu/orders'
import { ONBOARD_LIMITS } from '@/lib/onboard/config'
import { insertFeedback } from '@/lib/onboard/db'
import { findLocation } from '@/lib/onboard/live'
import { CLIENT_KEY, NO_STORE, onboardErrorResponse, readJson } from '@/lib/onboard/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, 'qrOrder')
  if (limited) return limited
  const body = await readJson(request)
  const rating = Number(body?.rating)
  const clientKey = typeof body?.clientKey === 'string' && CLIENT_KEY.test(body.clientKey) ? body.clientKey : null
  if (!body || !clientKey || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: 'Lütfen 1 ile 5 arasında bir puan seçin.' }, { status: 400 })
  }
  try {
    const location = typeof body.code === 'string' && body.code ? await findLocation(body.code) : null
    const saved = await insertFeedback({
      rating,
      comment: cleanText(body.comment, ONBOARD_LIMITS.feedbackCommentMax),
      location,
      locale: body.locale === 'en' ? 'en' : 'tr',
      clientKey,
    })
    return NextResponse.json({ ok: true, id: saved.id }, { status: saved.replayed ? 200 : 201, headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'onboard/feedback')
  }
}
