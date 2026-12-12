/**
 * Güne özel program (yalnızca o günü etkiler, otomatik programın önüne geçer).
 * GET    /api/admin/onboard/day?date=YYYY-MM-DD — o günün müdahalesi, standart ve geçerli program,
 *        ileri tarihli müdahaleler.
 * PUT    /api/admin/onboard/day { date, delayMin, stops|null, lunch: {start,end}|null|'standard',
 *        routeNote: {tr,en}|null, cancelled }
 * DELETE /api/admin/onboard/day?date=… — o günü standart programa döndürür.
 */
import { NextResponse } from 'next/server'
import { loadOnboardContent, parseL10n } from '@/lib/onboard/content'
import { deleteDayOverride, getDayOverride, listDayOverrides, parseStoredLunch, parseStoredStops, putDayOverride } from '@/lib/onboard/db'
import { effectiveProgram, istanbulDay, validateStops } from '@/lib/onboard/tourState'
import { NO_STORE, isDay, onboardErrorResponse, readJson, requireAdmin } from '@/lib/onboard/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

async function payload(day: string) {
  const { content, setupMissing } = await loadOnboardContent()
  let override = null
  let upcoming: Awaited<ReturnType<typeof listDayOverrides>> = []
  if (!setupMissing) {
    ;[override, upcoming] = await Promise.all([getDayOverride(day), listDayOverrides(istanbulDay())])
  }
  return { day, today: istanbulDay(), setupMissing, override, standard: content.standard, effective: effectiveProgram(content.standard, override, day), upcoming }
}

export async function GET(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const date = new URL(request.url).searchParams.get('date') ?? istanbulDay()
  if (!isDay(date)) return NextResponse.json({ error: 'Tarih geçersiz.' }, { status: 400 })
  try {
    return NextResponse.json(await payload(date), { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/day')
  }
}

export async function PUT(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const body = await readJson(request)
  if (!body || !isDay(body.date)) return NextResponse.json({ error: 'Tarih geçersiz.' }, { status: 400 })
  if (body.date < istanbulDay()) return NextResponse.json({ error: 'Geçmiş bir gün değiştirilemez.' }, { status: 400 })
  const delay = Number(body.delayMin ?? 0)
  if (!Number.isInteger(delay) || delay < -180 || delay > 600) return NextResponse.json({ error: 'Gecikme −180 ile 600 dakika arasında olmalı.' }, { status: 400 })

  let stops = null
  if (body.stops != null) {
    stops = parseStoredStops(body.stops)
    if (!stops) return NextResponse.json({ error: 'Duraklar okunamadı.' }, { status: 400 })
    const err = validateStops(stops)
    if (err) return NextResponse.json({ error: err }, { status: 400 })
  }
  // lunch: 'standard' → standart pencere; null → bugün öğle yok; {start,end} → özel pencere.
  let lunch: { start: string; end: string } | null | undefined
  if (body.lunch === 'standard' || body.lunch === undefined) lunch = undefined
  else if (body.lunch === null) lunch = null
  else {
    lunch = parseStoredLunch(body.lunch)
    if (!lunch) return NextResponse.json({ error: 'Öğle yemeği saatleri SS:DD biçiminde olmalı.' }, { status: 400 })
    if (lunch.end <= lunch.start) return NextResponse.json({ error: 'Öğle yemeğinin bitişi başlangıcından sonra olmalı.' }, { status: 400 })
  }
  try {
    await putDayOverride(
      { day: body.date, delayMin: delay, stops, lunch, routeNote: parseL10n(body.routeNote, 300), cancelled: body.cancelled === true },
      actor.name ?? 'Yönetici',
    )
    return NextResponse.json(await payload(body.date), { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/day:put')
  }
}

export async function DELETE(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const date = new URL(request.url).searchParams.get('date')
  if (!isDay(date)) return NextResponse.json({ error: 'Tarih geçersiz.' }, { status: 400 })
  try {
    await deleteDayOverride(date)
    return NextResponse.json(await payload(date), { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/day:delete')
  }
}
