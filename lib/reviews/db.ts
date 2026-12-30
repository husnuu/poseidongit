import { supabase } from '@/lib/supabase'
import { isSiteLocale, type SiteLocale } from '@/lib/i18n/config'
import type {
  GooglePlaceLink,
  GooglePlaceStats,
  GuestReview,
  RequestStatus,
  ReviewPhoto,
  ReviewRequest,
  ReviewSettings,
  ReviewStatus,
  ReviewTranslations,
} from './types'

/** Misafir yorumu tabloları (docs/supabase-reviews.sql). */

export const PHOTO_BUCKET = 'review-photos'

export class ReviewsSetupError extends Error {
  constructor() {
    super('Yorum tabloları bulunamadı. docs/supabase-reviews.sql dosyasını Supabase SQL Editor’de çalıştırın.')
  }
}

const TABLES = ['review_settings', 'review_requests', 'guest_reviews', 'google_place_stats']

function isMissing(message: string | undefined): boolean {
  const m = (message ?? '').toLowerCase()
  return TABLES.some((t) => m.includes(t)) && (m.includes('does not exist') || m.includes('could not find'))
}

function fail(context: string, error: { message?: string; code?: string } | null): never {
  if (isMissing(error?.message)) throw new ReviewsSetupError()
  throw new Error(`[reviews/${context}] ${error?.message ?? 'bilinmeyen hata'}`)
}

type Row = Record<string, unknown>

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null)
const asLocale = (v: unknown): SiteLocale => (typeof v === 'string' && isSiteLocale(v) ? v : 'tr')

// ── Ayarlar ─────────────────────────────────────────────────────────────────────

const DEFAULT_SETTINGS: ReviewSettings = {
  requestsEnabled: true,
  autoPublish: true,
  requireCheckin: false,
  googlePlaces: [],
  updatedAt: null,
  updatedBy: null,
}

function cleanPlaces(raw: unknown): GooglePlaceLink[] {
  if (!Array.isArray(raw)) return []
  const out: GooglePlaceLink[] = []
  const seen = new Set<string>()
  for (const p of raw) {
    if (!p || typeof p !== 'object') continue
    const r = p as Row
    const placeId = typeof r.placeId === 'string' ? r.placeId.trim() : ''
    if (!/^[A-Za-z0-9_-]{10,300}$/.test(placeId) || seen.has(placeId)) continue
    seen.add(placeId)
    const label = typeof r.label === 'string' ? r.label.trim().slice(0, 120) : ''
    const tourIds = Array.isArray(r.tourIds)
      ? [...new Set(r.tourIds.filter((t): t is string => typeof t === 'string' && /^[\w.-]{1,80}$/.test(t)))]
      : []
    out.push({ placeId, label: label || placeId, tourIds })
  }
  return out
}

export async function getReviewSettings(): Promise<ReviewSettings> {
  const { data, error } = await supabase.from('review_settings').select('*').eq('id', 1).maybeSingle()
  if (error) fail('settings', error)
  if (!data) return DEFAULT_SETTINGS
  const r = data as Row
  return {
    requestsEnabled: r.requests_enabled !== false,
    autoPublish: r.auto_publish !== false,
    requireCheckin: r.require_checkin === true,
    googlePlaces: cleanPlaces(r.google_places),
    updatedAt: str(r.updated_at),
    updatedBy: str(r.updated_by),
  }
}

export async function saveReviewSettings(
  patch: Partial<Pick<ReviewSettings, 'requestsEnabled' | 'autoPublish' | 'requireCheckin' | 'googlePlaces'>>,
  actor: string
): Promise<ReviewSettings> {
  const row: Row = { id: 1, updated_at: new Date().toISOString(), updated_by: actor }
  if (patch.requestsEnabled !== undefined) row.requests_enabled = patch.requestsEnabled
  if (patch.autoPublish !== undefined) row.auto_publish = patch.autoPublish
  if (patch.requireCheckin !== undefined) row.require_checkin = patch.requireCheckin
  if (patch.googlePlaces !== undefined) row.google_places = cleanPlaces(patch.googlePlaces)
  const { error } = await supabase.from('review_settings').upsert(row, { onConflict: 'id' })
  if (error) fail('settings/save', error)
  return getReviewSettings()
}

// ── Davetler ────────────────────────────────────────────────────────────────────

function mapRequest(r: Row): ReviewRequest {
  return {
    id: String(r.id),
    bookingId: String(r.booking_id),
    token: String(r.token),
    tourId: str(r.tour_id),
    tourTitle: str(r.tour_title),
    tourDate: str(r.tour_date),
    firstName: str(r.customer_first_name),
    lastName: str(r.customer_last_name),
    email: str(r.customer_email),
    locale: asLocale(r.locale),
    status: (str(r.status) ?? 'pending') as RequestStatus,
    attempts: typeof r.attempts === 'number' ? r.attempts : 0,
    sentAt: str(r.sent_at),
    openedAt: str(r.opened_at),
    error: str(r.error),
    createdBy: str(r.created_by),
    createdAt: String(r.created_at ?? ''),
  }
}

export async function findRequestByToken(token: string): Promise<ReviewRequest | null> {
  if (!/^[A-Za-z0-9_-]{24,64}$/.test(token)) return null
  const { data, error } = await supabase.from('review_requests').select('*').eq('token', token).maybeSingle()
  if (error) fail('request/token', error)
  return data ? mapRequest(data as Row) : null
}

export async function findRequestByBooking(bookingId: string): Promise<ReviewRequest | null> {
  const { data, error } = await supabase.from('review_requests').select('*').eq('booking_id', bookingId).maybeSingle()
  if (error) fail('request/booking', error)
  return data ? mapRequest(data as Row) : null
}

/** Bu rezervasyonlardan hangilerine daha önce davet oluşturuldu. */
export async function existingRequestBookingIds(bookingIds: string[]): Promise<Set<string>> {
  const out = new Set<string>()
  for (let i = 0; i < bookingIds.length; i += 200) {
    const chunk = bookingIds.slice(i, i + 200)
    const { data, error } = await supabase.from('review_requests').select('booking_id').in('booking_id', chunk)
    if (error) fail('request/existing', error)
    for (const r of (data ?? []) as Row[]) out.add(String(r.booking_id))
  }
  return out
}

export type NewRequest = {
  bookingId: string
  token: string
  tourId: string | null
  tourTitle: string | null
  tourDate: string | null
  firstName: string | null
  lastName: string | null
  email: string
  locale: SiteLocale
  createdBy: string
}

/** Daveti kaydeder; aynı rezervasyon için zaten varsa null döner (tekrar gönderimi önler). */
export async function createRequest(input: NewRequest): Promise<ReviewRequest | null> {
  const { data, error } = await supabase
    .from('review_requests')
    .insert({
      booking_id: input.bookingId,
      token: input.token,
      tour_id: input.tourId,
      tour_title: input.tourTitle,
      tour_date: input.tourDate,
      customer_first_name: input.firstName,
      customer_last_name: input.lastName,
      customer_email: input.email,
      locale: input.locale,
      status: 'pending',
      created_by: input.createdBy,
    })
    .select('*')
    .single()
  if (error) {
    if (error.code === '23505') return null
    fail('request/create', error)
  }
  return mapRequest(data as Row)
}

export async function updateRequest(
  id: string,
  patch: Partial<{ status: RequestStatus; attempts: number; sentAt: string; openedAt: string; error: string | null }>
): Promise<void> {
  const row: Row = {}
  if (patch.status !== undefined) row.status = patch.status
  if (patch.attempts !== undefined) row.attempts = patch.attempts
  if (patch.sentAt !== undefined) row.sent_at = patch.sentAt
  if (patch.openedAt !== undefined) row.opened_at = patch.openedAt
  if (patch.error !== undefined) row.error = patch.error
  const { error } = await supabase.from('review_requests').update(row).eq('id', id)
  if (error) fail('request/update', error)
}

/** Gönderimi başarısız olmuş, yeniden denenebilecek davetler. */
export async function listRetryableRequests(maxAttempts: number, limit: number): Promise<ReviewRequest[]> {
  const { data, error } = await supabase
    .from('review_requests')
    .select('*')
    .in('status', ['pending', 'failed'])
    .lt('attempts', maxAttempts)
    .order('created_at', { ascending: true })
    .limit(limit)
  if (error) fail('request/retry', error)
  return ((data ?? []) as Row[]).map(mapRequest)
}

export async function listRequests(opts: { since?: string; limit: number }): Promise<ReviewRequest[]> {
  let q = supabase.from('review_requests').select('*').order('created_at', { ascending: false }).limit(opts.limit)
  if (opts.since) q = q.gte('created_at', opts.since)
  const { data, error } = await q
  if (error) fail('request/list', error)
  return ((data ?? []) as Row[]).map(mapRequest)
}

// ── Yorumlar ────────────────────────────────────────────────────────────────────

function cleanPhotos(raw: unknown): ReviewPhoto[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((p): p is Row => !!p && typeof p === 'object')
    .map((p) => ({
      path: String(p.path ?? ''),
      thumbPath: String(p.thumbPath ?? p.path ?? ''),
      width: Number(p.width) || 0,
      height: Number(p.height) || 0,
      ...(p.hidden === true ? { hidden: true } : {}),
    }))
    .filter((p) => p.path.length > 0)
}

function cleanTranslations(raw: unknown): ReviewTranslations {
  const out: ReviewTranslations = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, v] of Object.entries(raw as Row)) {
    if (isSiteLocale(k) && typeof v === 'string' && v.trim()) out[k] = v
  }
  return out
}

function mapReview(r: Row): GuestReview {
  return {
    id: String(r.id),
    requestId: str(r.request_id),
    bookingId: str(r.booking_id),
    tourId: str(r.tour_id),
    tourTitle: str(r.tour_title),
    tourDate: str(r.tour_date),
    displayName: String(r.display_name ?? ''),
    rating: Number(r.rating) || 0,
    comment: str(r.comment),
    locale: asLocale(r.locale),
    originalLanguage: str(r.original_language),
    translations: cleanTranslations(r.translations),
    translatedAt: str(r.translated_at),
    translationError: str(r.translation_error),
    consentPublic: r.consent_public === true,
    status: (str(r.status) ?? 'private') as ReviewStatus,
    photos: cleanPhotos(r.photos),
    moderatedAt: str(r.moderated_at),
    moderatedBy: str(r.moderated_by),
    createdAt: String(r.created_at ?? ''),
  }
}

export async function getReviewByRequest(requestId: string): Promise<GuestReview | null> {
  const { data, error } = await supabase.from('guest_reviews').select('*').eq('request_id', requestId).maybeSingle()
  if (error) fail('review/request', error)
  return data ? mapReview(data as Row) : null
}

export async function getReview(id: string): Promise<GuestReview | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await supabase.from('guest_reviews').select('*').eq('id', id).maybeSingle()
  if (error) fail('review/get', error)
  return data ? mapReview(data as Row) : null
}

export type NewReview = {
  requestId: string
  bookingId: string
  tourId: string | null
  tourTitle: string | null
  tourDate: string | null
  displayName: string
  rating: number
  comment: string | null
  locale: SiteLocale
  consentPublic: boolean
  status: ReviewStatus
  photos: ReviewPhoto[]
}

/** Aynı rezervasyon için ikinci yorum kaydedilmez (null döner). */
export async function insertReview(input: NewReview): Promise<GuestReview | null> {
  const { data, error } = await supabase
    .from('guest_reviews')
    .insert({
      request_id: input.requestId,
      booking_id: input.bookingId,
      tour_id: input.tourId,
      tour_title: input.tourTitle,
      tour_date: input.tourDate,
      display_name: input.displayName,
      rating: input.rating,
      comment: input.comment,
      locale: input.locale,
      consent_public: input.consentPublic,
      status: input.status,
      photos: input.photos,
    })
    .select('*')
    .single()
  if (error) {
    if (error.code === '23505') return null
    fail('review/insert', error)
  }
  return mapReview(data as Row)
}

export async function updateReview(
  id: string,
  patch: Partial<{
    status: ReviewStatus
    displayName: string
    photos: ReviewPhoto[]
    originalLanguage: string | null
    translations: ReviewTranslations
    translatedAt: string | null
    translationError: string | null
    moderatedBy: string
  }>
): Promise<GuestReview> {
  const row: Row = {}
  if (patch.status !== undefined) row.status = patch.status
  if (patch.displayName !== undefined) row.display_name = patch.displayName
  if (patch.photos !== undefined) row.photos = patch.photos
  if (patch.originalLanguage !== undefined) row.original_language = patch.originalLanguage
  if (patch.translations !== undefined) row.translations = patch.translations
  if (patch.translatedAt !== undefined) row.translated_at = patch.translatedAt
  if (patch.translationError !== undefined) row.translation_error = patch.translationError
  if (patch.moderatedBy !== undefined) {
    row.moderated_by = patch.moderatedBy
    row.moderated_at = new Date().toISOString()
  }
  const { data, error } = await supabase.from('guest_reviews').update(row).eq('id', id).select('*').single()
  if (error) fail('review/update', error)
  return mapReview(data as Row)
}

export async function listReviews(opts: { since?: string; limit: number }): Promise<GuestReview[]> {
  let q = supabase.from('guest_reviews').select('*').order('created_at', { ascending: false }).limit(opts.limit)
  if (opts.since) q = q.gte('created_at', opts.since)
  const { data, error } = await q
  if (error) fail('review/list', error)
  return ((data ?? []) as Row[]).map(mapReview)
}

/** Sitede gösterilen yorumlar (tur verilirse yalnızca o turun). */
export async function listPublishedReviews(tourId: string | null, limit: number): Promise<GuestReview[]> {
  let q = supabase
    .from('guest_reviews')
    .select('*')
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (tourId) q = q.eq('tour_id', tourId)
  const { data, error } = await q
  if (error) fail('review/published', error)
  return ((data ?? []) as Row[]).map(mapReview)
}

/** Çevirisi henüz yapılmamış yorumlar (yorumu olanlar). */
export async function listUntranslatedReviews(limit: number): Promise<GuestReview[]> {
  const { data, error } = await supabase
    .from('guest_reviews')
    .select('*')
    .is('translated_at', null)
    .not('comment', 'is', null)
    .order('created_at', { ascending: true })
    .limit(limit)
  if (error) fail('review/untranslated', error)
  return ((data ?? []) as Row[]).map(mapReview)
}

// ── Fotoğraflar ─────────────────────────────────────────────────────────────────

export async function uploadPhoto(path: string, body: Buffer, contentType: string): Promise<void> {
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, body, { contentType, upsert: false })
  if (error) {
    if (/bucket not found/i.test(error.message)) throw new ReviewsSetupError()
    throw new Error(`[reviews/photo] ${error.message}`)
  }
}

export async function removePhotos(paths: string[]): Promise<void> {
  if (paths.length === 0) return
  const { error } = await supabase.storage.from(PHOTO_BUCKET).remove(paths)
  if (error) console.error('[reviews/photo] silinemedi', error.message)
}

export function photoUrl(path: string): string {
  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl
}

// ── Google puanları ─────────────────────────────────────────────────────────────

function mapStats(r: Row): GooglePlaceStats {
  const rating = r.rating == null ? null : Number(r.rating)
  const count = r.review_count == null ? null : Number(r.review_count)
  return {
    placeId: String(r.place_id),
    name: str(r.name),
    rating: rating != null && Number.isFinite(rating) ? rating : null,
    reviewCount: count != null && Number.isFinite(count) ? count : null,
    mapsUrl: str(r.maps_url),
    fetchedAt: str(r.fetched_at),
    error: str(r.error),
  }
}

export async function listGoogleStats(): Promise<GooglePlaceStats[]> {
  const { data, error } = await supabase.from('google_place_stats').select('*')
  if (error) fail('google/list', error)
  return ((data ?? []) as Row[]).map(mapStats)
}

export async function saveGoogleStats(
  placeId: string,
  patch: { name?: string | null; rating?: number | null; reviewCount?: number | null; mapsUrl?: string | null; fetchedAt?: string; error: string | null }
): Promise<void> {
  const row: Row = { place_id: placeId, error: patch.error, updated_at: new Date().toISOString() }
  if (patch.name !== undefined) row.name = patch.name
  if (patch.rating !== undefined) row.rating = patch.rating
  if (patch.reviewCount !== undefined) row.review_count = patch.reviewCount
  if (patch.mapsUrl !== undefined) row.maps_url = patch.mapsUrl
  if (patch.fetchedAt !== undefined) row.fetched_at = patch.fetchedAt
  const { error } = await supabase.from('google_place_stats').upsert(row, { onConflict: 'place_id' })
  if (error) fail('google/save', error)
}
