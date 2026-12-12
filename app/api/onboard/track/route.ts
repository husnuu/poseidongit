/**
 * POST /api/onboard/track { code?, events: string[] } — kişisel veri içermeyen kullanım sayaçları
 * (portal açılışı, görüntülenen bölüm, Wi-Fi kopyalama, değerlendirme bağlantısı, tanıtım kartı).
 * Yalnızca bilinen olay adları sayılır; hata müşteriye hiç yansımaz.
 */
import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { trackMetrics, OnboardSetupError } from '@/lib/onboard/db'
import { istanbulDay } from '@/lib/onboard/tourState'
import { isTrackEvent } from '@/lib/onboard/text'
import { readJson } from '@/lib/onboard/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, 'qrRead')
  if (limited) return new NextResponse(null, { status: 204 })
  const body = await readJson(request)
  const events = Array.isArray(body?.events) ? body.events.filter(isTrackEvent).slice(0, 20) : []
  if (events.length) {
    try {
      await trackMetrics(istanbulDay(), events)
    } catch (e) {
      if (!(e instanceof OnboardSetupError)) console.error('[onboard/track]', e)
    }
  }
  return new NextResponse(null, { status: 204 })
}
