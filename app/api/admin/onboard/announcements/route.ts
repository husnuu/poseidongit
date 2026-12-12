/**
 * GET  /api/admin/onboard/announcements — son 2 günün ve ileri tarihli duyurular.
 * POST /api/admin/onboard/announcements { textTr, textEn?, level, durationMin (15–720) | endsAt, startsAt? }
 * Duyuru yayın aralığında portalın ana ekranında ve tur programında görünür.
 */
import { NextResponse } from 'next/server'
import { cleanText } from '@/lib/qrMenu/orders'
import { ONBOARD_LIMITS } from '@/lib/onboard/config'
import { createAnnouncement, listRecentAnnouncements } from '@/lib/onboard/db'
import { NO_STORE, onboardErrorResponse, readJson, requireAdmin } from '@/lib/onboard/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  try {
    const since = new Date(Date.now() - 2 * 86_400_000).toISOString()
    return NextResponse.json({ announcements: await listRecentAnnouncements(since), serverTime: new Date().toISOString() }, { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/announcements')
  }
}

export async function POST(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const body = await readJson(request)
  const textTr = cleanText(body?.textTr, ONBOARD_LIMITS.announcementMax)
  if (!body || !textTr) return NextResponse.json({ error: 'Duyuru metni boş olamaz.' }, { status: 400 })
  const startsAt = typeof body.startsAt === 'string' && !Number.isNaN(Date.parse(body.startsAt)) ? new Date(body.startsAt) : new Date()
  let endsAt: Date
  if (typeof body.endsAt === 'string' && !Number.isNaN(Date.parse(body.endsAt))) endsAt = new Date(body.endsAt)
  else {
    const dur = Number(body.durationMin)
    if (!Number.isFinite(dur) || dur < 15 || dur > 720) return NextResponse.json({ error: 'Süre 15 dakika ile 12 saat arasında olmalı.' }, { status: 400 })
    endsAt = new Date(startsAt.getTime() + dur * 60_000)
  }
  if (endsAt <= startsAt) return NextResponse.json({ error: 'Bitiş, başlangıçtan sonra olmalı.' }, { status: 400 })
  try {
    const a = await createAnnouncement(
      {
        textTr,
        textEn: cleanText(body.textEn, ONBOARD_LIMITS.announcementMax),
        level: body.level === 'warning' ? 'warning' : 'info',
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      },
      actor.name ?? 'Yönetici',
    )
    return NextResponse.json({ announcement: a }, { status: 201, headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/announcements:post')
  }
}
