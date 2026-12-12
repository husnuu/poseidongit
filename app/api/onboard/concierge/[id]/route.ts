/**
 * POST /api/onboard/concierge/<id> { k, action: 'cancel' } — misafir, personel henüz kabul
 * etmemişse kendi talebini geri alabilir. k: talep oluşturulurken verilen erişim anahtarı.
 */
import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { safeTokenEqual } from '@/lib/qrMenu/orders'
import { getConciergeRequest, updateConciergeIf } from '@/lib/onboard/db'
import { toCustomerRequest } from '@/lib/onboard/concierge'
import { NO_STORE, onboardErrorResponse, readJson } from '@/lib/onboard/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = await rateLimitResponse(request, 'qrOrder')
  if (limited) return limited
  const { id } = await params
  const body = await readJson(request)
  if (!body || body.action !== 'cancel' || typeof body.k !== 'string') return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  try {
    const found = await getConciergeRequest(id)
    if (!found || !safeTokenEqual(body.k, found.accessToken)) return NextResponse.json({ error: 'Talep bulunamadı.' }, { status: 404 })
    if (found.request.status !== 'new') {
      return NextResponse.json(
        { error: 'Ekibimiz talebinizi aldı; artık buradan iptal edilemez.', request: toCustomerRequest(found.request, true) },
        { status: 409, headers: NO_STORE },
      )
    }
    const updated = await updateConciergeIf(id, ['new'], { status: 'cancelled', cancelled_at: new Date().toISOString(), cancelled_by: 'Misafir' })
    if (!updated) {
      const fresh = await getConciergeRequest(id)
      return NextResponse.json(
        { error: 'Ekibimiz talebinizi aldı; artık buradan iptal edilemez.', request: fresh ? toCustomerRequest(fresh.request, true) : null },
        { status: 409, headers: NO_STORE },
      )
    }
    return NextResponse.json({ request: toCustomerRequest(updated, true) }, { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'onboard/concierge:cancel')
  }
}
