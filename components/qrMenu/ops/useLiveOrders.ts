'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { QR_POLL_STAFF_MS } from '@/lib/qrMenu/config'
import type { QrOrder } from '@/lib/qrMenu/types'

export type LiveState<T> = {
  data: T | null
  /** Son başarılı yenileme (cihaz saati). */
  updatedAt: number | null
  /** Bağlantı koptu: son veri gösterilmeye devam eder. */
  offline: boolean
  unauthorized: boolean
  error: string | null
  /** Sunucu saati − cihaz saati (ms): bekleme süreleri cihaz saati yanlış olsa da doğru çıkar. */
  clockOffset: number
  refresh: () => Promise<void>
}

/**
 * Canlı liste: belirli aralıklarla sorar; hata olunca aralığı uzatır (en fazla 15 sn), internet
 * gelince / sekme öne gelince hemen yeniler. Aynı anda tek istek; eski yanıt yenisini ezmez.
 */
export function useLivePoll<T extends { serverTime?: string }>(url: string | null, intervalMs = QR_POLL_STAFF_MS): LiveState<T> {
  const [data, setData] = useState<T | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [offline, setOffline] = useState(false)
  const [unauthorized, setUnauthorized] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [clockOffset, setClockOffset] = useState(0)
  const inFlight = useRef(false)
  const failures = useRef(0)
  const seq = useRef(0)

  const refresh = useCallback(async () => {
    if (!url || inFlight.current) return
    inFlight.current = true
    const mySeq = ++seq.current
    try {
      const res = await fetch(url, { cache: 'no-store', credentials: 'include' })
      if (res.status === 401) {
        setUnauthorized(true)
        return
      }
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(body.error || 'Liste alınamadı.')
        failures.current += 1
        return
      }
      if (mySeq !== seq.current) return
      setData(body as T)
      setError(null)
      setOffline(false)
      setUpdatedAt(Date.now())
      failures.current = 0
      const st = (body as T).serverTime
      if (st) setClockOffset(Date.parse(st) - Date.now())
    } catch {
      failures.current += 1
      setOffline(true)
    } finally {
      inFlight.current = false
    }
  }, [url])

  useEffect(() => {
    if (!url) return
    let timer = 0
    let stopped = false
    const loop = async () => {
      if (stopped) return
      if (document.visibilityState === 'visible') await refresh()
      const backoff = Math.min(15_000, intervalMs * Math.pow(1.6, Math.min(failures.current, 5)))
      timer = window.setTimeout(loop, failures.current ? backoff : intervalMs)
    }
    void loop()
    const now = () => void refresh()
    const onVisible = () => document.visibilityState === 'visible' && now()
    window.addEventListener('online', now)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      window.removeEventListener('online', now)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [url, intervalMs, refresh])

  return { data, updatedAt, offline, unauthorized, error, clockOffset, refresh }
}

/** Dakikalık saat (bekleme süreleri için), cihaz-sunucu farkı düzeltilmiş. */
export function useNow(offset: number, everyMs = 15_000): number {
  const [now, setNow] = useState(() => Date.now() + offset)
  useEffect(() => {
    setNow(Date.now() + offset)
    const id = window.setInterval(() => setNow(Date.now() + offset), everyMs)
    return () => window.clearInterval(id)
  }, [offset, everyMs])
  return now
}

export function minutesSince(iso: string | null, now: number): number {
  if (!iso) return 0
  const t = Date.parse(iso)
  return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / 60_000)) : 0
}

/** Önceki listede olmayan sipariş / yeni hazır olan sipariş: ses + vurgu için. */
export function diffOrders(prev: QrOrder[] | null, next: QrOrder[]) {
  if (!prev) return { added: [] as QrOrder[], becameReady: [] as QrOrder[] }
  const before = new Map(prev.map((o) => [o.id, o]))
  return {
    added: next.filter((o) => !before.has(o.id)),
    becameReady: next.filter((o) => o.status === 'ready' && before.get(o.id)?.status !== 'ready'),
  }
}
