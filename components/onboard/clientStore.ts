/**
 * Poseidon Onboard — tarayıcıda saklananlar: son canlı bilgi (bağlantı koparsa program
 * saate göre ilerlemeye devam etsin), concierge talep anahtarları, değerlendirme gönderildi bilgisi.
 */
import type { OnboardLive } from '@/lib/onboard/types'

const LIVE_KEY = 'poseidon-onboard-live'
const REQ_KEY = 'poseidon-onboard-requests'
const FEEDBACK_KEY = 'poseidon-onboard-feedback'
const PENDING_REQ_KEY = 'poseidon-onboard-pending-request'

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    if (value == null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* depolama yok: yalnızca bellekte */
  }
}

export type CachedLive = { live: OnboardLive; fetchedAt: number; offsetMs: number; code: string | null }

export function loadCachedLive(code: string | null): CachedLive | null {
  const c = read<CachedLive>(LIVE_KEY)
  if (!c || !c.live?.program || c.code !== code) return null
  return c
}

export function saveCachedLive(c: CachedLive) {
  write(LIVE_KEY, c)
}

export type RequestRef = { id: string; k: string; code: string; at: number }

export function loadRequestRefs(code: string): RequestRef[] {
  const list = read<RequestRef[]>(REQ_KEY)
  if (!Array.isArray(list)) return []
  return list.filter((r) => r && r.code === code && Date.now() - (r.at || 0) < 16 * 3600_000)
}

export function rememberRequest(ref: RequestRef) {
  const list = (read<RequestRef[]>(REQ_KEY) ?? []).filter((r) => r && r.id !== ref.id && Date.now() - (r.at || 0) < 16 * 3600_000)
  list.unshift(ref)
  write(REQ_KEY, list.slice(0, 30))
}

/** Gönderilirken bağlantı koparsa aynı anahtarla yeniden denenir (ikinci talep açılmaz). */
export type PendingRequest = { clientKey: string; code: string; service: string; note: string; at: number }

export function loadPendingRequest(code: string, service: string): PendingRequest | null {
  const p = read<PendingRequest>(PENDING_REQ_KEY)
  if (!p || p.code !== code || p.service !== service || Date.now() - p.at > 10 * 60_000) return null
  return p
}

export function savePendingRequest(p: PendingRequest | null) {
  write(PENDING_REQ_KEY, p)
}

export function feedbackSentToday(day: string): boolean {
  return read<string>(FEEDBACK_KEY) === day
}

export function markFeedbackSent(day: string) {
  write(FEEDBACK_KEY, day)
}

export function newKey(): string {
  const bytes = new Uint8Array(18)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

// ─── Kullanım sayaçları (toplu, sessiz) ───────────────────────────────────────

let queue: string[] = []
let timer = 0
let trackCode: string | null = null

function flush() {
  timer = 0
  if (!queue.length) return
  const body = JSON.stringify({ code: trackCode, events: queue.splice(0, 20) })
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/onboard/track', new Blob([body], { type: 'application/json' }))
      return
    }
  } catch {
    /* yoksay */
  }
  void fetch('/api/onboard/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
}

export function track(event: string, code: string | null = trackCode) {
  if (typeof window === 'undefined') return
  trackCode = code
  queue.push(event)
  if (!timer) timer = window.setTimeout(flush, 1500)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flush)
}
