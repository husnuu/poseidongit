/**
 * Concierge (garson çağır, masamı temizlet …) — yalnızca konum QR koduyla.
 *
 * POST /api/onboard/concierge { code, service, note?, clientKey, locale }
 *   Konum koddan gelir; müşteri değiştiremez. Aynı konumdan aynı hizmet için açık talep varsa
 *   yenisi açılmaz, mevcut talep döner (duplicate). Yeni tamamlanmış hizmet için kısa bekleme var.
 * GET /api/onboard/concierge?code=<kod>&refs=<id>.<k>,<id>.<k>
 *   Bu konumun bugünkü talepleri ve durumları; notu yalnızca talebi gönderen cihaz görür.
 */
import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { safeTokenEqual, cleanText } from '@/lib/qrMenu/orders'
import { isConciergeService, ONBOARD_LIMITS, servicesForSection } from '@/lib/onboard/config'
import { loadOnboardContent } from '@/lib/onboard/content'
import { createConciergeRequest, listLocationRequests } from '@/lib/onboard/db'
import { toCustomerRequest } from '@/lib/onboard/concierge'
import { findLocation } from '@/lib/onboard/live'
import { istanbulDay } from '@/lib/onboard/tourState'
import { CLIENT_KEY, NO_STORE, onboardErrorResponse, readJson } from '@/lib/onboard/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, 'qrOrder')
  if (limited) return limited
  const body = await readJson(request)
  if (!body) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  const clientKey = typeof body.clientKey === 'string' && CLIENT_KEY.test(body.clientKey) ? body.clientKey : null
  if (!clientKey || !isConciergeService(body.service)) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  const locale = body.locale === 'en' ? 'en' : 'tr'
  try {
    const location = await findLocation(typeof body.code === 'string' ? body.code : '')
    if (!location) {
      return NextResponse.json({ error: 'Bu hizmet için bulunduğunuz yerdeki QR kodu okutun.', code: 'location_required' }, { status: 404 })
    }
    const { concierge } = await loadOnboardContent()
    if (!servicesForSection(concierge, location.section).includes(body.service)) {
      return NextResponse.json({ error: 'Bu hizmet bulunduğunuz bölümde sunulmuyor.', code: 'not_available' }, { status: 403 })
    }
    const result = await createConciergeRequest({
      location,
      service: body.service,
      note: cleanText(body.note, ONBOARD_LIMITS.conciergeNoteMax),
      clientKey,
      locale,
      cooldownSec: concierge.cooldownSec,
    })
    if (result.kind === 'cooldown') {
      return NextResponse.json(
        { error: 'Bu talep az önce tamamlandı. Biraz sonra yeniden deneyebilirsiniz.', code: 'cooldown', secondsLeft: result.secondsLeft },
        { status: 429, headers: NO_STORE },
      )
    }
    if (result.kind === 'duplicate') {
      return NextResponse.json({ duplicate: true, request: toCustomerRequest(result.request, false) }, { status: 200, headers: NO_STORE })
    }
    return NextResponse.json(
      { duplicate: false, request: toCustomerRequest(result.request, true), token: result.accessToken },
      { status: result.kind === 'created' ? 201 : 200, headers: NO_STORE },
    )
  } catch (e) {
    return onboardErrorResponse(e, 'onboard/concierge')
  }
}

export async function GET(request: Request) {
  const limited = await rateLimitResponse(request, 'qrRead')
  if (limited) return limited
  const url = new URL(request.url)
  const refs = new Map<string, string>()
  for (const part of (url.searchParams.get('refs') ?? '').split(',').slice(0, 30)) {
    const dot = part.indexOf('.')
    if (dot > 0) refs.set(part.slice(0, dot), part.slice(dot + 1))
  }
  try {
    const location = await findLocation(url.searchParams.get('code'))
    if (!location) return NextResponse.json({ error: 'Bu QR kod geçerli değil.' }, { status: 404, headers: NO_STORE })
    const rows = await listLocationRequests(location.code, istanbulDay())
    const requests = rows.map(({ request: r, accessToken }) => {
      const k = refs.get(r.id)
      return toCustomerRequest(r, !!k && safeTokenEqual(k, accessToken))
    })
    return NextResponse.json({ requests, serverTime: new Date().toISOString() }, { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'onboard/concierge:list')
  }
}
