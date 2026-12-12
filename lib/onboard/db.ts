import { randomBytes } from 'node:crypto'
import { supabase } from '@/lib/supabase'
import { todayStrIstanbul } from '@/lib/istanbulTime'
import { locationDisplayName } from '@/lib/qrMenu/config'
import type { QrLocation } from '@/lib/qrMenu/types'
import { isConciergeService } from './config'
import { isHhmm } from './tourState'
import type {
  Announcement,
  ConciergeRequest,
  ConciergeServiceKey,
  ConciergeStatus,
  DayOverride,
  FeedbackEntry,
  L10n,
  OnboardLocale,
  ProgramStop,
} from './types'

/**
 * Poseidon Onboard — Supabase erişimi (yalnızca sunucu, service role).
 * Tablolar docs/supabase-onboard.sql ile oluşturulur.
 */

export class OnboardSetupError extends Error {
  constructor() {
    super('Onboard tabloları bulunamadı. docs/supabase-onboard.sql dosyasını Supabase SQL Editor’de çalıştırın.')
  }
}

function isMissing(message: string | undefined): boolean {
  const m = (message ?? '').toLowerCase()
  return m.includes('onboard_') && (m.includes('does not exist') || m.includes('could not find'))
}

function fail(context: string, error: { message?: string } | null): never {
  if (isMissing(error?.message)) throw new OnboardSetupError()
  throw new Error(`[onboard] ${context}: ${error?.message ?? 'bilinmeyen hata'}`)
}

type Row = Record<string, unknown>
const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

function l10n(v: unknown): L10n | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Row
  const tr = typeof r.tr === 'string' ? r.tr : ''
  const en = typeof r.en === 'string' ? r.en : ''
  return tr || en ? { tr, en } : null
}

// ─── Ayarlar ───────────────────────────────────────────────────────────────────

export const SETTINGS_SECTIONS = ['standard_program', 'phase_content', 'promos', 'guide', 'wifi', 'links', 'concierge', 'emergency', 'vessel_map'] as const
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]
export type OnboardSettingsRow = Partial<Record<SettingsSection, unknown>> & { updatedAt: string | null; updatedBy: string | null }

export function isSettingsSection(v: unknown): v is SettingsSection {
  return typeof v === 'string' && (SETTINGS_SECTIONS as readonly string[]).includes(v)
}

export async function getOnboardSettings(): Promise<OnboardSettingsRow> {
  const { data, error } = await supabase.from('onboard_settings').select('*').eq('id', 1).maybeSingle()
  if (error) fail('ayarlar okunamadı', error)
  const r = (data ?? {}) as Row
  const out: OnboardSettingsRow = { updatedAt: strOrNull(r.updated_at), updatedBy: strOrNull(r.updated_by) }
  for (const k of SETTINGS_SECTIONS) if (r[k] != null) out[k] = r[k]
  return out
}

/** Bir bölümü yazar; null → varsayılana döner. */
export async function setOnboardSetting(section: SettingsSection, value: unknown, by: string): Promise<void> {
  const { error } = await supabase
    .from('onboard_settings')
    .upsert({ id: 1, [section]: value, updated_at: new Date().toISOString(), updated_by: by }, { onConflict: 'id' })
  if (error) fail('ayar kaydedilemedi', error)
}

// ─── Güne özel program ─────────────────────────────────────────────────────────

function toStops(v: unknown): ProgramStop[] | null {
  if (!Array.isArray(v)) return null
  const out: ProgramStop[] = []
  for (const [i, raw] of v.entries()) {
    if (!raw || typeof raw !== 'object') continue
    const r = raw as Row
    const title = l10n(r.title)
    if (!isHhmm(r.time) || !title) continue
    const kind = r.kind === 'departure' || r.kind === 'arrival' ? r.kind : 'stop'
    out.push({
      id: str(r.id) || `x${i + 1}`,
      time: r.time,
      departAt: isHhmm(r.departAt) ? r.departAt : null,
      kind,
      title,
      description: l10n(r.description) ?? { tr: '', en: '' },
      tag: strOrNull(r.tag),
      coveSlug: strOrNull(r.coveSlug),
      imageUrl: strOrNull(r.imageUrl),
      swim: r.swim === true,
      lunch: r.lunch === true,
    })
  }
  return out
}

function toLunch(v: unknown): { start: string; end: string } | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Row
  return isHhmm(r.start) && isHhmm(r.end) ? { start: r.start, end: r.end } : null
}

export { toStops as parseStoredStops, toLunch as parseStoredLunch }

function toOverride(r: Row): DayOverride {
  return {
    day: str(r.day).slice(0, 10),
    delayMin: Number(r.delay_min) || 0,
    stops: toStops(r.stops),
    // lunch sütunu: null → standart pencere; {"none": true} → bugün öğle penceresi yok.
    lunch: r.lunch == null ? undefined : (r.lunch as Row).none === true ? null : toLunch(r.lunch) ?? undefined,
    routeNote: l10n(r.route_note),
    cancelled: r.cancelled === true,
    updatedAt: strOrNull(r.updated_at),
    updatedBy: strOrNull(r.updated_by),
  }
}

export async function getDayOverride(day: string): Promise<DayOverride | null> {
  const { data, error } = await supabase.from('onboard_day_programs').select('*').eq('day', day).maybeSingle()
  if (error) fail('günlük program okunamadı', error)
  return data ? toOverride(data as Row) : null
}

export async function listDayOverrides(fromDay: string, limit = 30): Promise<DayOverride[]> {
  const { data, error } = await supabase.from('onboard_day_programs').select('*').gte('day', fromDay).order('day').limit(limit)
  if (error) fail('günlük programlar okunamadı', error)
  return ((data ?? []) as Row[]).map(toOverride)
}

export async function putDayOverride(o: Omit<DayOverride, 'updatedAt' | 'updatedBy'>, by: string): Promise<DayOverride> {
  const row = {
    day: o.day,
    delay_min: Math.round(o.delayMin),
    stops: o.stops,
    lunch: o.lunch === undefined ? null : o.lunch === null ? { none: true } : o.lunch,
    route_note: o.routeNote,
    cancelled: o.cancelled,
    updated_at: new Date().toISOString(),
    updated_by: by,
  }
  const { data, error } = await supabase.from('onboard_day_programs').upsert(row, { onConflict: 'day' }).select('*').single()
  if (error) fail('günlük program kaydedilemedi', error)
  return toOverride(data as Row)
}

export async function deleteDayOverride(day: string): Promise<void> {
  const { error } = await supabase.from('onboard_day_programs').delete().eq('day', day)
  if (error) fail('günlük program silinemedi', error)
}

// ─── Duyurular ─────────────────────────────────────────────────────────────────

function toAnnouncement(r: Row): Announcement {
  return {
    id: str(r.id),
    text: { tr: str(r.text_tr), en: str(r.text_en) },
    level: r.level === 'warning' ? 'warning' : 'info',
    startsAt: str(r.starts_at),
    endsAt: str(r.ends_at),
    isActive: r.is_active !== false,
    createdAt: str(r.created_at),
    createdBy: strOrNull(r.created_by),
  }
}

/** Şu an yayında olanlar (müşteri). */
export async function listLiveAnnouncements(now = new Date()): Promise<Announcement[]> {
  const iso = now.toISOString()
  const { data, error } = await supabase
    .from('onboard_announcements')
    .select('*')
    .eq('is_active', true)
    .lte('starts_at', iso)
    .gt('ends_at', iso)
    .order('starts_at', { ascending: false })
    .limit(5)
  if (error) fail('duyurular okunamadı', error)
  return ((data ?? []) as Row[]).map(toAnnouncement)
}

export async function listRecentAnnouncements(sinceIso: string, limit = 50): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('onboard_announcements')
    .select('*')
    .gte('ends_at', sinceIso)
    .order('starts_at', { ascending: false })
    .limit(limit)
  if (error) fail('duyurular okunamadı', error)
  return ((data ?? []) as Row[]).map(toAnnouncement)
}

export async function createAnnouncement(
  input: { textTr: string; textEn: string | null; level: 'info' | 'warning'; startsAt: string; endsAt: string },
  by: string,
): Promise<Announcement> {
  const { data, error } = await supabase
    .from('onboard_announcements')
    .insert({ text_tr: input.textTr, text_en: input.textEn, level: input.level, starts_at: input.startsAt, ends_at: input.endsAt, is_active: true, created_by: by })
    .select('*')
    .single()
  if (error) fail('duyuru kaydedilemedi', error)
  return toAnnouncement(data as Row)
}

export async function updateAnnouncement(id: string, patch: { isActive?: boolean; endsAt?: string }): Promise<Announcement | null> {
  const row: Row = {}
  if (patch.isActive !== undefined) row.is_active = patch.isActive
  if (patch.endsAt !== undefined) row.ends_at = patch.endsAt
  const { data, error } = await supabase.from('onboard_announcements').update(row).eq('id', id).select('*')
  if (error) fail('duyuru güncellenemedi', error)
  const r = (data ?? [])[0] as Row | undefined
  return r ? toAnnouncement(r) : null
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const { error } = await supabase.from('onboard_announcements').delete().eq('id', id)
  if (error) fail('duyuru silinemedi', error)
}

// ─── Concierge talepleri ───────────────────────────────────────────────────────

export const OPEN_STATUSES: ConciergeStatus[] = ['new', 'accepted', 'in_progress']

function toRequest(r: Row): ConciergeRequest {
  const section = str(r.location_section)
  const label = str(r.location_label)
  const status = str(r.status) as ConciergeStatus
  return {
    id: str(r.id),
    service: (isConciergeService(r.service) ? r.service : 'help') as ConciergeServiceKey,
    note: strOrNull(r.note),
    location: {
      id: strOrNull(r.location_id),
      code: str(r.location_code),
      section,
      deck: strOrNull(r.location_deck),
      kind: str(r.location_kind),
      label,
      name: locationDisplayName({ section, label }),
    },
    locale: r.locale === 'en' ? 'en' : 'tr',
    status: ['new', 'accepted', 'in_progress', 'done', 'cancelled'].includes(status) ? status : 'new',
    acceptedAt: strOrNull(r.accepted_at),
    acceptedBy: strOrNull(r.accepted_by),
    startedAt: strOrNull(r.started_at),
    doneAt: strOrNull(r.done_at),
    doneBy: strOrNull(r.done_by),
    cancelledAt: strOrNull(r.cancelled_at),
    cancelledBy: strOrNull(r.cancelled_by),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at ?? r.created_at),
  }
}

export type CreateConciergeResult =
  | { kind: 'created'; request: ConciergeRequest; accessToken: string }
  /** Aynı cihazın tekrar gönderdiği istek (bağlantı koptu, yeniden denendi). */
  | { kind: 'replayed'; request: ConciergeRequest; accessToken: string }
  /** Bu konumdan aynı hizmet için açık bir talep zaten var. */
  | { kind: 'duplicate'; request: ConciergeRequest }
  /** Az önce tamamlandı; bekleme süresi dolmadı. */
  | { kind: 'cooldown'; secondsLeft: number }

async function findByClientKey(clientKey: string): Promise<Row | null> {
  const { data, error } = await supabase.from('onboard_concierge_requests').select('*').eq('client_key', clientKey).maybeSingle()
  if (error) fail('talep okunamadı', error)
  return (data as Row) ?? null
}

async function findOpen(code: string, service: ConciergeServiceKey): Promise<Row | null> {
  const { data, error } = await supabase
    .from('onboard_concierge_requests')
    .select('*')
    .eq('location_code', code)
    .eq('service', service)
    .in('status', OPEN_STATUSES)
    .limit(1)
  if (error) fail('talep okunamadı', error)
  return ((data ?? [])[0] as Row) ?? null
}

export async function createConciergeRequest(input: {
  location: QrLocation
  service: ConciergeServiceKey
  note: string | null
  clientKey: string
  locale: OnboardLocale
  cooldownSec: number
}): Promise<CreateConciergeResult> {
  const replay = await findByClientKey(input.clientKey)
  if (replay) return { kind: 'replayed', request: toRequest(replay), accessToken: str(replay.access_token) }

  const open = await findOpen(input.location.code, input.service)
  if (open) return { kind: 'duplicate', request: toRequest(open) }

  if (input.cooldownSec > 0) {
    const since = new Date(Date.now() - input.cooldownSec * 1000).toISOString()
    const { data, error } = await supabase
      .from('onboard_concierge_requests')
      .select('done_at')
      .eq('location_code', input.location.code)
      .eq('service', input.service)
      .eq('status', 'done')
      .gte('done_at', since)
      .order('done_at', { ascending: false })
      .limit(1)
    if (error) fail('talep okunamadı', error)
    const last = strOrNull(((data ?? [])[0] as Row | undefined)?.done_at)
    if (last) {
      const left = Math.ceil((new Date(last).getTime() + input.cooldownSec * 1000 - Date.now()) / 1000)
      if (left > 0) return { kind: 'cooldown', secondsLeft: left }
    }
  }

  const accessToken = randomBytes(18).toString('base64url')
  const { data, error } = await supabase
    .from('onboard_concierge_requests')
    .insert({
      client_key: input.clientKey,
      access_token: accessToken,
      service: input.service,
      note: input.note,
      location_id: input.location.id,
      location_code: input.location.code,
      location_section: input.location.section,
      location_deck: input.location.deck,
      location_kind: input.location.kind,
      location_label: input.location.label,
      locale: input.locale,
      status: 'new',
      business_date: todayStrIstanbul(),
    })
    .select('*')
    .single()
  if (error) {
    // Aynı anda iki istek: biri kazanır, diğeri açık talebi ya da kendi tekrarını görür.
    if (/duplicate|unique/i.test(error.message ?? '')) {
      const again = await findByClientKey(input.clientKey)
      if (again) return { kind: 'replayed', request: toRequest(again), accessToken: str(again.access_token) }
      const other = await findOpen(input.location.code, input.service)
      if (other) return { kind: 'duplicate', request: toRequest(other) }
    }
    fail('talep kaydedilemedi', error)
  }
  return { kind: 'created', request: toRequest(data as Row), accessToken }
}

export async function getConciergeRequest(id: string): Promise<{ request: ConciergeRequest; accessToken: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await supabase.from('onboard_concierge_requests').select('*').eq('id', id).maybeSingle()
  if (error) fail('talep okunamadı', error)
  if (!data) return null
  return { request: toRequest(data as Row), accessToken: str((data as Row).access_token) }
}

/** Bir konumun bugünkü talepleri (müşteri: kendi masasındaki çağrıların durumu). */
export async function listLocationRequests(code: string, day: string): Promise<{ request: ConciergeRequest; accessToken: string }[]> {
  const { data, error } = await supabase
    .from('onboard_concierge_requests')
    .select('*')
    .eq('location_code', code)
    .eq('business_date', day)
    .order('created_at', { ascending: false })
    .limit(30)
  if (error) fail('talepler okunamadı', error)
  return ((data ?? []) as Row[]).map((r) => ({ request: toRequest(r), accessToken: str(r.access_token) }))
}

export async function listConciergeRequests(filter: { statuses?: ConciergeStatus[]; day?: string; limit?: number }): Promise<ConciergeRequest[]> {
  let q = supabase.from('onboard_concierge_requests').select('*')
  if (filter.statuses?.length) q = q.in('status', filter.statuses)
  if (filter.day) q = q.eq('business_date', filter.day)
  const { data, error } = await q.order('created_at', { ascending: false }).limit(filter.limit ?? 200)
  if (error) fail('talepler okunamadı', error)
  return ((data ?? []) as Row[]).map(toRequest)
}

/** Yalnızca durum `from` içindeyse yazar; aksi halde null (başkası çoktan değiştirmiş). */
export async function updateConciergeIf(id: string, from: ConciergeStatus[], patch: Row): Promise<ConciergeRequest | null> {
  const { data, error } = await supabase
    .from('onboard_concierge_requests')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .in('status', from)
    .select('*')
  if (error) fail('talep güncellenemedi', error)
  const r = (data ?? [])[0] as Row | undefined
  return r ? toRequest(r) : null
}

// ─── Değerlendirmeler ──────────────────────────────────────────────────────────

function toFeedback(r: Row): FeedbackEntry {
  return {
    id: str(r.id),
    rating: Number(r.rating) || 0,
    comment: strOrNull(r.comment),
    location: { code: strOrNull(r.location_code), section: strOrNull(r.location_section), label: strOrNull(r.location_label) },
    locale: r.locale === 'en' ? 'en' : 'tr',
    businessDate: str(r.business_date).slice(0, 10),
    createdAt: str(r.created_at),
  }
}

export async function insertFeedback(input: {
  rating: number
  comment: string | null
  location: QrLocation | null
  locale: OnboardLocale
  clientKey: string
}): Promise<{ id: string; replayed: boolean }> {
  const { data, error } = await supabase
    .from('onboard_feedback')
    .insert({
      client_key: input.clientKey,
      rating: input.rating,
      comment: input.comment,
      location_code: input.location?.code ?? null,
      location_section: input.location?.section ?? null,
      location_label: input.location?.label ?? null,
      locale: input.locale,
      business_date: todayStrIstanbul(),
    })
    .select('id')
    .single()
  if (error) {
    if (/duplicate|unique/i.test(error.message ?? '')) {
      const { data: again } = await supabase.from('onboard_feedback').select('id').eq('client_key', input.clientKey).maybeSingle()
      if (again) return { id: str((again as Row).id), replayed: true }
    }
    fail('değerlendirme kaydedilemedi', error)
  }
  return { id: str((data as Row).id), replayed: false }
}

export async function listFeedback(filter: { from: string; to: string; limit?: number }): Promise<FeedbackEntry[]> {
  const { data, error } = await supabase
    .from('onboard_feedback')
    .select('*')
    .gte('business_date', filter.from)
    .lte('business_date', filter.to)
    .order('created_at', { ascending: false })
    .limit(filter.limit ?? 500)
  if (error) fail('değerlendirmeler okunamadı', error)
  return ((data ?? []) as Row[]).map(toFeedback)
}

// ─── Kullanım istatistikleri ───────────────────────────────────────────────────

export async function trackMetrics(day: string, metrics: string[]): Promise<void> {
  if (!metrics.length) return
  const { error } = await supabase.rpc('onboard_track', { p_day: day, p_metrics: metrics })
  if (error) fail('istatistik yazılamadı', error)
}

export async function statsRange(from: string, to: string): Promise<{ day: string; metric: string; count: number }[]> {
  const { data, error } = await supabase
    .from('onboard_stats_daily')
    .select('day, metric, count')
    .gte('day', from)
    .lte('day', to)
    .order('day')
    .limit(5000)
  if (error) fail('istatistik okunamadı', error)
  return ((data ?? []) as Row[]).map((r) => ({ day: str(r.day).slice(0, 10), metric: str(r.metric), count: Number(r.count) || 0 }))
}

export async function conciergeCountsRange(from: string, to: string): Promise<{ service: string; status: string; createdAt: string; doneAt: string | null; acceptedAt: string | null }[]> {
  const { data, error } = await supabase
    .from('onboard_concierge_requests')
    .select('service, status, created_at, accepted_at, done_at')
    .gte('business_date', from)
    .lte('business_date', to)
    .limit(5000)
  if (error) fail('talepler okunamadı', error)
  return ((data ?? []) as Row[]).map((r) => ({
    service: str(r.service),
    status: str(r.status),
    createdAt: str(r.created_at),
    doneAt: strOrNull(r.done_at),
    acceptedAt: strOrNull(r.accepted_at),
  }))
}
