/** POST /api/admin/reviews/send — tek rezervasyona değerlendirme daveti gönder. Gövde: { bookingId } */
import { NextResponse } from 'next/server'
import { sendReviewRequestForBooking } from '@/lib/reviews/sweep'
import { NO_STORE, actorName, readJson, requireAdmin, reviewsErrorResponse } from '@/lib/reviews/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const body = await readJson(request)
  const bookingId = typeof body?.bookingId === 'string' ? body.bookingId.trim() : ''
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(bookingId)) return NextResponse.json({ error: 'Rezervasyon numarası geçersiz.' }, { status: 400 })
  try {
    const res = await sendReviewRequestForBooking(bookingId, actorName(actor))
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status })
    return NextResponse.json({ ok: true, resent: res.resent, email: res.request.email }, { headers: NO_STORE })
  } catch (e) {
    return reviewsErrorResponse(e, 'admin/reviews/send')
  }
}
