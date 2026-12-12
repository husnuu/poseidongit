import {
  CONCIERGE_SERVICES,
  CTA_KEYS,
  DEFAULT_CONCIERGE,
  DEFAULT_EMERGENCY,
  DEFAULT_PHASES,
  DEFAULT_VESSEL_MAP,
  ONBOARD_VESSEL,
  GUIDE_ICONS,
  ONBOARD_LIMITS,
  PHASE_KEYS,
  PROMO_KEYS,
  defaultGuide,
  defaultPromos,
} from './config'
import { OnboardSetupError, getOnboardSettings, parseStoredLunch, parseStoredStops, type OnboardSettingsRow } from './db'
import { getOnboardSanity, type OnboardSanityData } from './sanity'
import { validateStops } from './tourState'
import type {
  ConciergeSettings,
  CtaKey,
  DayProgram,
  GuideItem,
  L10n,
  OnboardContent,
  PhaseContent,
  PhaseKey,
  Promo,
  ReviewLinks,
  WifiInfo,
  VesselMapSettings,
} from './types'

/**
 * Portal içeriği = sitedeki gerçek veri (Sanity) + yönetimin Onboard ayarları.
 * Ayar bölümü boşsa varsayılan kullanılır; her bölüm ayrı ayrı "varsayılana döndür"ülebilir.
 */

type Row = Record<string, unknown>
const isObj = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v)
const clip = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function parseL10n(v: unknown, max = 600): L10n | null {
  if (!isObj(v)) return null
  const tr = clip(v.tr, max)
  const en = clip(v.en, max)
  return tr || en ? { tr, en } : null
}

/** Site içi yol (/yat-kiralama) ya da https adresi; başka hiçbir şey (javascript:, //evil). */
export function safeHref(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  if (!s) return null
  if (s.startsWith('/') && !s.startsWith('//') && !/[\s\\]/.test(s)) return s.slice(0, 300)
  try {
    const u = new URL(s)
    return u.protocol === 'https:' ? u.toString().slice(0, 500) : null
  } catch {
    return null
  }
}

export function safeImageUrl(v: unknown): string | null {
  const h = safeHref(v)
  if (!h) return null
  if (h.startsWith('/')) return h
  return /^https:\/\/cdn\.sanity\.io\//.test(h) ? h : null
}

// ─── Bölüm ayrıştırıcıları (okurken hoşgörülü, yazarken aynı kurallar) ──────────

export function parsePhases(v: unknown): Partial<Record<PhaseKey, PhaseContent>> {
  const out: Partial<Record<PhaseKey, PhaseContent>> = {}
  if (!isObj(v)) return out
  for (const k of PHASE_KEYS) {
    const p = v[k]
    if (!isObj(p)) continue
    const title = parseL10n(p.title, 80)
    const body = parseL10n(p.body, 400)
    if (!title || !body) continue
    out[k] = {
      title,
      body,
      menuCategories: Array.isArray(p.menuCategories)
        ? p.menuCategories.filter((c): c is string => typeof c === 'string' && /^[a-z0-9_-]{1,40}$/.test(c)).slice(0, 6)
        : [],
      ctas: Array.isArray(p.ctas) ? (p.ctas.filter((c) => (CTA_KEYS as string[]).includes(c as string)) as CtaKey[]).slice(0, 4) : [],
    }
  }
  return out
}

export function parsePromos(v: unknown): Partial<Record<Promo['key'], Partial<Promo>>> {
  const out: Partial<Record<Promo['key'], Partial<Promo>>> = {}
  if (!Array.isArray(v)) return out
  for (const p of v) {
    if (!isObj(p) || !(PROMO_KEYS as string[]).includes(p.key as string)) continue
    const key = p.key as Promo['key']
    out[key] = {
      enabled: p.enabled === true,
      title: parseL10n(p.title, 90) ?? undefined,
      body: parseL10n(p.body, 240) ?? { tr: '', en: '' },
      cta: parseL10n(p.cta, 40) ?? undefined,
      href: key === 'upgrade' ? null : safeHref(p.href),
      imageUrl: safeImageUrl(p.imageUrl),
    }
  }
  return out
}

export function parseGuide(v: unknown): GuideItem[] | null {
  if (!Array.isArray(v)) return null
  const out: GuideItem[] = []
  const seen = new Set<string>()
  for (const g of v.slice(0, 30)) {
    if (!isObj(g)) continue
    const key = clip(g.key, 40).replace(/[^a-z0-9_-]/gi, '') || `g${out.length + 1}`
    if (seen.has(key)) continue
    const title = parseL10n(g.title, 80)
    if (!title) continue
    seen.add(key)
    const body = parseL10n(g.body, 600) ?? { tr: '', en: '' }
    out.push({
      key,
      icon: (GUIDE_ICONS as readonly string[]).includes(g.icon as string) ? (g.icon as string) : 'info',
      title,
      body,
      deck: parseL10n(g.deck, 40),
      // Açıklaması olmayan madde müşteriye gösterilmez.
      enabled: g.enabled === true && !!(body.tr || body.en),
      source: clip(g.source, 120) || null,
    })
  }
  return out
}

export function parseWifi(v: unknown): WifiInfo | null {
  if (!isObj(v)) return null
  const ssid = clip(v.ssid, 64)
  if (!ssid) return null
  return {
    enabled: v.enabled !== false,
    ssid,
    password: clip(v.password, 64),
    note: parseL10n(v.note, 200) ?? { tr: '', en: '' },
  }
}

export function parseVesselMap(v: unknown): VesselMapSettings {
  return isObj(v) ? { embed: v.embed === true } : DEFAULT_VESSEL_MAP
}

export function parseLinks(v: unknown, fallbackGoogle: string | null): ReviewLinks {
  const r = isObj(v) ? v : {}
  const google = 'google' in r ? safeHref(r.google) : fallbackGoogle
  const tripadvisor = safeHref(r.tripadvisor)
  return {
    google: google && /^https:/.test(google) ? google : null,
    tripadvisor: tripadvisor && /^https:/.test(tripadvisor) ? tripadvisor : null,
  }
}

export function parseConcierge(v: unknown): ConciergeSettings {
  if (!isObj(v)) return DEFAULT_CONCIERGE
  const disabled: ConciergeSettings['disabled'] = {}
  if (isObj(v.disabled)) {
    for (const k of CONCIERGE_SERVICES) {
      const list = v.disabled[k]
      if (Array.isArray(list)) {
        const sections = list.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim().slice(0, 60))
        if (sections.length) disabled[k] = Array.from(new Set(sections)).slice(0, 30)
      }
    }
  }
  const cd = Number(v.cooldownSec)
  return { disabled, cooldownSec: Number.isFinite(cd) ? Math.min(1800, Math.max(0, Math.round(cd))) : ONBOARD_LIMITS.defaultCooldownSec }
}

export function parseStandardProgram(v: unknown): DayProgram | null {
  if (!isObj(v)) return null
  const stops = parseStoredStops(v.stops)
  if (!stops || validateStops(stops)) return null
  return { stops, lunch: parseStoredLunch(v.lunch) }
}

// ─── Birleştirme ───────────────────────────────────────────────────────────────

export type OnboardContentResult = {
  content: OnboardContent
  concierge: ConciergeSettings
  settings: OnboardSettingsRow
  sanity: OnboardSanityData
  /** docs/supabase-onboard.sql henüz çalıştırılmadı: portal varsayılanlarla çalışır. */
  setupMissing: boolean
}

export function buildContent(sanity: OnboardSanityData, settings: OnboardSettingsRow): OnboardContent {
  const phasesOverride = parsePhases(settings.phase_content)
  const phases = Object.fromEntries(PHASE_KEYS.map((k) => [k, phasesOverride[k] ?? DEFAULT_PHASES[k]])) as Record<PhaseKey, PhaseContent>

  const promoOverride = parsePromos(settings.promos)
  const promos = defaultPromos(sanity.images).map((d) => {
    const o = promoOverride[d.key]
    if (!o) return d
    return {
      ...d,
      enabled: o.enabled ?? d.enabled,
      title: o.title ?? d.title,
      body: o.body ?? d.body,
      cta: o.cta ?? d.cta,
      href: d.key === 'upgrade' ? null : o.href ?? d.href,
      imageUrl: o.imageUrl ?? d.imageUrl,
    }
  })

  const guide = parseGuide(settings.guide) ?? defaultGuide({ wc: sanity.boat.wc, amenities: sanity.boat.amenities, classBullets: sanity.classBullets })
  const standard = parseStandardProgram(settings.standard_program) ?? sanity.standard
  return {
    tourTitle: sanity.tourTitle,
    boatName: sanity.boat.name,
    boatImageUrl: sanity.boat.imageUrl,
    meetingPoint: sanity.meetingPoint,
    boardingTime: sanity.boardingTime,
    standard,
    coves: sanity.coves,
    guide,
    phases,
    promos,
    wifi: parseWifi(settings.wifi),
    links: parseLinks(settings.links, sanity.reviewsUrl),
    vessel: {
      name: ONBOARD_VESSEL.name,
      mmsi: ONBOARD_VESSEL.mmsi,
      mapUrl: ONBOARD_VESSEL.mapUrl,
      profileUrl: ONBOARD_VESSEL.profileUrl,
      embed: parseVesselMap(settings.vessel_map).embed,
    },
    emergency: parseL10n(settings.emergency, 400) ?? DEFAULT_EMERGENCY,
    // Konuma göre daraltılır (servicesForSection); genel portalda concierge yok.
    conciergeServices: [...CONCIERGE_SERVICES],
    faqs: sanity.faqs,
    contact: sanity.contact,
    logoUrl: sanity.logoUrl,
  }
}

export async function loadOnboardContent(): Promise<OnboardContentResult> {
  const sanity = await getOnboardSanity()
  let settings: OnboardSettingsRow = { updatedAt: null, updatedBy: null }
  let setupMissing = false
  try {
    settings = await getOnboardSettings()
  } catch (e) {
    if (e instanceof OnboardSetupError) setupMissing = true
    else console.error('[onboard] ayarlar okunamadı, varsayılanlar kullanılıyor', e)
  }
  return { content: buildContent(sanity, settings), concierge: parseConcierge(settings.concierge), settings, sanity, setupMissing }
}
