/**
 * GET   /api/admin/onboard/settings — portal içeriği: kaydedilmiş bölümler, geçerli (varsayılanla
 *       birleşmiş) içerik ve sitedeki kaynak bilgiler (Sanity).
 * PATCH /api/admin/onboard/settings { section, value } — bir bölümü kaydeder; value null → varsayılana döner.
 */
import { NextResponse } from 'next/server'
import {
  parseConcierge,
  parseGuide,
  parseL10n,
  parseLinks,
  parsePhases,
  parsePromos,
  parseStandardProgram,
  parseVesselMap,
  parseWifi,
  loadOnboardContent,
} from '@/lib/onboard/content'
import { isSettingsSection, setOnboardSetting, type SettingsSection } from '@/lib/onboard/db'
import { validateStops } from '@/lib/onboard/tourState'
import { listLocations } from '@/lib/qrMenu/db'
import { NO_STORE, onboardErrorResponse, readJson, requireAdmin } from '@/lib/onboard/adminHttp'
import { parseStoredStops } from '@/lib/onboard/db'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

async function sections(): Promise<string[]> {
  try {
    const locs = await listLocations()
    return Array.from(new Set(locs.map((l) => l.section.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'tr'))
  } catch {
    return []
  }
}

export async function GET(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  try {
    const [{ content, concierge, settings, sanity, setupMissing }, secs] = await Promise.all([loadOnboardContent(), sections()])
    return NextResponse.json(
      {
        setupMissing,
        content,
        concierge,
        saved: Object.fromEntries(Object.entries(settings).filter(([k]) => isSettingsSection(k))),
        updatedAt: settings.updatedAt,
        updatedBy: settings.updatedBy,
        sanityStandard: sanity.standard,
        sanity: { reviewsUrl: sanity.reviewsUrl, boat: sanity.boat, classBullets: sanity.classBullets },
        sections: secs,
      },
      { headers: NO_STORE },
    )
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/settings')
  }
}

function clean(section: SettingsSection, value: unknown): { ok: true; value: unknown } | { ok: false; error: string } {
  if (value === null) return { ok: true, value: null }
  switch (section) {
    case 'standard_program': {
      const v = value as { stops?: unknown; lunch?: unknown }
      const stops = parseStoredStops(v?.stops)
      if (!stops) return { ok: false, error: 'Program okunamadı.' }
      const err = validateStops(stops)
      if (err) return { ok: false, error: err }
      const parsed = parseStandardProgram({ stops, lunch: v.lunch })
      return parsed ? { ok: true, value: parsed } : { ok: false, error: 'Program okunamadı.' }
    }
    case 'phase_content':
      return { ok: true, value: parsePhases(value) }
    case 'promos':
      return { ok: true, value: Object.entries(parsePromos(value)).map(([key, p]) => ({ key, ...p })) }
    case 'guide': {
      const g = parseGuide(value)
      return g ? { ok: true, value: g } : { ok: false, error: 'Rehber okunamadı.' }
    }
    case 'wifi': {
      const w = parseWifi(value)
      return w ? { ok: true, value: w } : { ok: false, error: 'Ağ adı (SSID) boş olamaz.' }
    }
    case 'links': {
      const raw = value as { google?: unknown; tripadvisor?: unknown }
      for (const k of ['google', 'tripadvisor'] as const) {
        const s = typeof raw?.[k] === 'string' ? (raw[k] as string).trim() : ''
        if (s && !/^https:\/\//.test(s)) return { ok: false, error: 'Bağlantılar https:// ile başlamalı.' }
      }
      return { ok: true, value: parseLinks(value, null) }
    }
    case 'concierge':
      return { ok: true, value: parseConcierge(value) }
    case 'emergency': {
      const e = parseL10n(value, 400)
      return e ? { ok: true, value: e } : { ok: false, error: 'Acil durum metni boş olamaz.' }
    }
    case 'vessel_map':
      return { ok: true, value: parseVesselMap(value) }
  }
}

export async function PATCH(request: Request) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const body = await readJson(request)
  if (!body || !isSettingsSection(body.section) || !('value' in body)) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  const cleaned = clean(body.section, body.value)
  if (!cleaned.ok) return NextResponse.json({ error: cleaned.error }, { status: 400 })
  try {
    await setOnboardSetting(body.section, cleaned.value, actor.name ?? 'Yönetici')
    return GET(request)
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/settings:patch')
  }
}
