import { createHash, randomBytes, timingSafeEqual } from 'crypto'
import { supabase } from '@/lib/supabase'
import { parasutConfig, type ParasutConfig } from './config'
import { ParasutError, isMissingTable } from './errors'
import { open, seal } from './secretBox'

const TABLE = 'parasut_connection'
const EPOCH = new Date(0).toISOString()
const REQUEST_TIMEOUT_MS = 15_000
/** Kilit, token isteğinin zaman aşımından uzun olmalı. */
const LOCK_MS = 25_000

export interface ConnectionRow {
  company_id: string | null
  company_name: string | null
  access_token_enc: string | null
  refresh_token_enc: string | null
  access_expires_at: string | null
  refreshed_at: string | null
  needs_reauth: boolean
  last_error: string | null
  oauth_state: string | null
  oauth_verifier_enc: string | null
  oauth_expires_at: string | null
  vat_rate_tour: number | string | null
  vat_rate_yacht: number | string | null
  auto_issue: boolean
}

export async function loadConnection(): Promise<{ row: ConnectionRow | null; tableMissing: boolean }> {
  const { data, error } = await supabase.from(TABLE).select('*').eq('id', 1).maybeSingle()
  if (error) {
    if (isMissingTable(error)) return { row: null, tableMissing: true }
    throw new ParasutError('temporary', `Bağlantı kaydı okunamadı: ${error.message}`)
  }
  return { row: (data as ConnectionRow | null) ?? null, tableMissing: false }
}

export async function saveConnection(patch: Record<string, unknown>): Promise<void> {
  const { error } = await supabase
    .from(TABLE)
    .upsert({ id: 1, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'id' })
  if (error) throw new ParasutError('temporary', `Bağlantı kaydı yazılamadı: ${error.message}`)
}

export function isConnected(row: ConnectionRow | null): row is ConnectionRow {
  return !!row?.refresh_token_enc && !!row.company_id && !row.needs_reauth
}

export function vatRateFor(row: ConnectionRow, kind: string): number | null {
  const raw = kind === 'yacht' ? row.vat_rate_yacht : row.vat_rate_tour
  if (raw === null || raw === undefined || raw === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

/** Kart ödemesinin faturası otomatik resmileştirilip müşteriye e-postalanacak mı? */
export async function willMailInvoice(kind: 'tour' | 'yacht'): Promise<boolean> {
  if (!parasutConfig()) return false
  try {
    const { row } = await loadConnection()
    return isConnected(row) && row.auto_issue === true && vatRateFor(row, kind) != null
  } catch {
    return false
  }
}

// ─── Hesabı bağlama (OAuth + PKCE) ─────────────────────────────────────────────

/** Yöneticinin gönderileceği Paraşüt giriş adresi. `state` ayrıca çerezde de tutulur. */
export async function beginConnect(): Promise<{ url: string; state: string }> {
  const config = requireConfig()
  const state = randomBytes(24).toString('base64url')
  const verifier = randomBytes(48).toString('base64url')
  await saveConnection({
    oauth_state: state,
    oauth_verifier_enc: seal(verifier),
    oauth_expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
  })
  const query = [
    ['client_id', config.clientId],
    ['redirect_uri', config.redirectUri],
    ['response_type', 'code'],
    ['scope', 'openid offline_access'],
    ['state', state],
    ['code_challenge', createHash('sha256').update(verifier).digest('base64url')],
    ['code_challenge_method', 'S256'],
    ['kc_idp_hint', 'parasut'],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&')
  return { url: `${config.authUrl}?${query}`, state }
}

/** Paraşüt'ten dönüş: kodu anahtarlara çevirir ve saklar. Firma seçimi ayrı adımdır. */
export async function completeConnect(input: { code: string; state: string; cookieState: string }): Promise<void> {
  const config = requireConfig()
  const { row } = await loadConnection()
  const valid =
    !!row?.oauth_state &&
    safeEqual(row.oauth_state, input.state) &&
    safeEqual(row.oauth_state, input.cookieState) &&
    !!row.oauth_expires_at &&
    new Date(row.oauth_expires_at).getTime() > Date.now()
  if (!valid || !row) throw new ParasutError('permanent', 'Bağlantı isteği geçersiz veya süresi dolmuş. Yeniden deneyin.')
  const verifier = open(row.oauth_verifier_enc)
  // Aynı dönüş adresi ikinci kez kullanılamasın.
  await saveConnection({ oauth_state: null, oauth_verifier_enc: null, oauth_expires_at: null })
  if (!verifier) throw new ParasutError('permanent', 'Bağlantı isteği okunamadı. Yeniden deneyin.')
  const token = await requestToken(config, {
    grant_type: 'authorization_code',
    code: input.code,
    redirect_uri: config.redirectUri,
    code_verifier: verifier,
  })
  if (!token.refresh_token) throw new ParasutError('permanent', 'Paraşüt kalıcı erişim anahtarı vermedi.')
  await saveConnection({
    ...tokenPatch(token),
    company_id: null,
    company_name: null,
  })
}

export async function disconnect(): Promise<void> {
  await saveConnection({
    company_id: null,
    company_name: null,
    access_token_enc: null,
    refresh_token_enc: null,
    access_expires_at: null,
    needs_reauth: false,
    last_error: null,
  })
}

// ─── Erişim anahtarı ───────────────────────────────────────────────────────────

interface TokenResponse {
  access_token: string
  refresh_token?: string
  expires_in?: number
}

/**
 * Geçerli erişim anahtarı. Süresi dolmak üzereyse (veya `rejected` olarak verilen anahtar
 * API'den 401 aldıysa) yeniler. Yenileme tek seferde bir işlemde yapılır: Paraşüt her
 * yenilemede yeni bir anahtar verdiği için iki paralel yenileme bağlantıyı koparabilir.
 */
export async function getAccessToken(rejected?: string): Promise<string> {
  const config = requireConfig()
  for (let round = 0; round < 24; round += 1) {
    const { row } = await loadConnection()
    if (!row?.refresh_token_enc) throw new ParasutError('auth', 'Paraşüt hesabı bağlı değil.')
    if (row.needs_reauth) throw new ParasutError('auth', 'Paraşüt hesabını yeniden bağlayın.')
    const usable = usableToken(row, rejected)
    if (usable) return usable

    const locked = await lockForRefresh()
    if (locked) {
      // Kilidi beklerken başka bir işlem yenilemiş olabilir.
      const fresh = usableToken(locked, rejected)
      if (fresh) {
        await saveConnection({ refresh_lock_until: EPOCH })
        return fresh
      }
      return refresh(config, locked)
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new ParasutError('temporary', 'Paraşüt oturumu şu an yenileniyor.')
}

/** Anahtar 30 gün kullanılmazsa ölür; günlük görev kışın da bağlantıyı canlı tutar. */
export async function keepConnectionAlive(): Promise<'fresh' | 'refreshed' | 'not_connected'> {
  const { row } = await loadConnection()
  if (!row?.refresh_token_enc || row.needs_reauth) return 'not_connected'
  const age = row.refreshed_at ? Date.now() - new Date(row.refreshed_at).getTime() : Infinity
  if (age < 7 * 24 * 3600_000) return 'fresh'
  await getAccessToken(open(row.access_token_enc) ?? undefined)
  return 'refreshed'
}

function usableToken(row: ConnectionRow, rejected?: string): string | null {
  const expires = row.access_expires_at ? new Date(row.access_expires_at).getTime() : 0
  if (expires - Date.now() < 45_000) return null
  const token = open(row.access_token_enc)
  return token && token !== rejected ? token : null
}

async function lockForRefresh(): Promise<ConnectionRow | null> {
  const now = Date.now()
  const { data, error } = await supabase
    .from(TABLE)
    .update({ refresh_lock_until: new Date(now + LOCK_MS).toISOString() })
    .eq('id', 1)
    .lt('refresh_lock_until', new Date(now).toISOString())
    .select('*')
    .maybeSingle()
  if (error) throw new ParasutError('temporary', `Yenileme kilidi alınamadı: ${error.message}`)
  return (data as ConnectionRow | null) ?? null
}

async function refresh(config: ParasutConfig, row: ConnectionRow): Promise<string> {
  const refreshToken = open(row.refresh_token_enc)
  if (!refreshToken) {
    await saveConnection({
      needs_reauth: true,
      last_error: 'Kayıtlı anahtar okunamadı (client secret değişmiş olabilir).',
      refresh_lock_until: EPOCH,
    })
    throw new ParasutError('auth', 'Paraşüt hesabını yeniden bağlayın.')
  }
  let token: TokenResponse
  try {
    token = await requestToken(config, { grant_type: 'refresh_token', refresh_token: refreshToken })
  } catch (err) {
    const auth = err instanceof ParasutError && err.kind === 'auth'
    await saveConnection({
      ...(auth ? { needs_reauth: true } : {}),
      last_error: err instanceof Error ? err.message : String(err),
      refresh_lock_until: EPOCH,
    }).catch(() => {})
    throw err
  }
  // Eski anahtar artık geçersiz olabilir: yenisi mutlaka yazılmalı.
  const patch = { ...tokenPatch(token), refresh_lock_until: EPOCH }
  try {
    await saveConnection(patch)
  } catch {
    await new Promise((r) => setTimeout(r, 700))
    await saveConnection(patch)
  }
  return token.access_token
}

function tokenPatch(token: TokenResponse): Record<string, unknown> {
  const seconds = Number(token.expires_in)
  return {
    access_token_enc: seal(token.access_token),
    ...(token.refresh_token ? { refresh_token_enc: seal(token.refresh_token) } : {}),
    access_expires_at: new Date(Date.now() + (Number.isFinite(seconds) ? seconds : 60) * 1000).toISOString(),
    refreshed_at: new Date().toISOString(),
    needs_reauth: false,
    last_error: null,
  }
}

async function requestToken(config: ParasutConfig, params: Record<string, string>): Promise<TokenResponse> {
  let res: Response
  try {
    res = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...params, client_id: config.clientId, client_secret: config.clientSecret }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: 'no-store',
    })
  } catch {
    throw new ParasutError('temporary', 'Paraşüt giriş sunucusuna ulaşılamadı.')
  }
  const json = (await res.json().catch(() => null)) as (TokenResponse & { error?: string }) | null
  if (res.ok && json?.access_token) return json
  if (json?.error === 'invalid_grant') {
    throw new ParasutError('auth', 'Paraşüt erişimi sona ermiş. Hesabı yeniden bağlayın.', res.status)
  }
  if (json?.error === 'invalid_client' || json?.error === 'unauthorized_client') {
    throw new ParasutError('permanent', 'Paraşüt client ID veya client secret hatalı.', res.status)
  }
  if (res.status >= 500 || res.status === 429) {
    throw new ParasutError('temporary', `Paraşüt giriş sunucusu yanıt vermedi (${res.status}).`, res.status)
  }
  throw new ParasutError('permanent', `Paraşüt girişi reddetti (${json?.error ?? res.status}).`, res.status)
}

function requireConfig(): ParasutConfig {
  const config = parasutConfig()
  if (!config) throw new ParasutError('permanent', 'Paraşüt anahtarları tanımlı değil.')
  return config
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
