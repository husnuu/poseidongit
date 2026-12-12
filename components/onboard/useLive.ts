'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ONBOARD_POLL_LIVE_MS } from '@/lib/onboard/config'
import type { OnboardLive } from '@/lib/onboard/types'
import { loadCachedLive, saveCachedLive } from './clientStore'

export type LiveState = {
  live: OnboardLive
  /** Telefon saati ile sunucu saati farkı (ms). Hesaplar sunucu saatine göre yapılır. */
  offsetMs: number
  fetchedAt: number
  offline: boolean
  /** Son başarılı güncellemeden bu yana 2 dakikadan fazla geçti. */
  stale: boolean
  refresh: () => Promise<void>
}

/**
 * Canlı bilgi: sunucudan gelen ilk değerle başlar, 30 sn'de bir (sekme açıkken) yenilenir ve
 * tarayıcıda saklanır. Bağlantı koparsa son bilinen program saate göre işlemeye devam eder.
 */
export function useLive(code: string | null, initial: OnboardLive): LiveState {
  const [state, setState] = useState(() => ({
    live: initial,
    offsetMs: plausibleOffset(Date.parse(initial.serverTime) - Date.now()),
    fetchedAt: Date.now(),
    failedSince: 0,
  }))
  const [offline, setOffline] = useState(false)
  const [, force] = useState(0)
  const inflight = useRef(false)

  useEffect(() => {
    const age = Date.now() - Date.parse(initial.serverTime)
    const cached = loadCachedLive(code)
    if (cached && Date.parse(cached.live.serverTime) > Date.parse(initial.serverTime)) {
      // Sayfa çevrimdışı önbellekten açıldı: tarayıcıdaki daha yeni bilgiyle devam et.
      setState({ live: cached.live, offsetMs: cached.offsetMs, fetchedAt: cached.fetchedAt, failedSince: 0 })
    } else if (Math.abs(age) < 2 * 60_000) {
      saveCachedLive({ live: initial, fetchedAt: Date.now(), offsetMs: Date.parse(initial.serverTime) - Date.now(), code })
    }
    if (Math.abs(age) >= 2 * 60_000) void refreshRef.current()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const refresh = useCallback(async () => {
    if (inflight.current) return
    inflight.current = true
    const started = Date.now()
    try {
      const res = await fetch(`/api/onboard/live${code ? `?code=${encodeURIComponent(code)}` : ''}`, { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      const live = (await res.json()) as OnboardLive
      const rtt = Date.now() - started
      const offsetMs = Date.parse(live.serverTime) + rtt / 2 - Date.now()
      const fetchedAt = Date.now()
      setState({ live, offsetMs, fetchedAt, failedSince: 0 })
      setOffline(false)
      saveCachedLive({ live, fetchedAt, offsetMs, code })
    } catch {
      setState((s) => ({ ...s, failedSince: s.failedSince || Date.now() }))
      setOffline(typeof navigator !== 'undefined' && navigator.onLine === false)
    } finally {
      inflight.current = false
    }
  }, [code])

  const refreshRef = useRef(refresh)
  refreshRef.current = refresh

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
      else force((n) => n + 1)
    }, ONBOARD_POLL_LIVE_MS)
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    const onOnline = () => {
      setOffline(false)
      void refresh()
    }
    const onOffline = () => setOffline(true)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [refresh])

  return {
    live: state.live,
    offsetMs: state.offsetMs,
    fetchedAt: state.fetchedAt,
    offline,
    stale: state.failedSince > 0 && Date.now() - state.fetchedAt > 2 * 60_000,
    refresh,
  }
}

/**
 * Sunucu ile telefon saati arasındaki fark. 10 dakikadan büyükse sayfa önbellekten gelmiştir
 * (eski sunucu saati); o durumda telefonun saati kullanılır.
 */
function plausibleOffset(d: number): number {
  return Math.abs(d) < 10 * 60_000 ? d : 0
}

/**
 * Saniyede bir yenilenen "şimdi" (sunucu saatine göre). İlk çizim `seedMs` (sayfayı üreten sunucu
 * saati) ile yapılır: sunucu ve tarayıcı aynı içeriği çizer, hidrasyon uyuşmazlığı olmaz; hemen
 * ardından gerçek saate geçilir.
 */
export function useNow(offsetMs: number, seedMs: number, intervalMs = 1000): number {
  const [now, setNow] = useState(seedMs)
  useEffect(() => {
    setNow(Date.now() + offsetMs)
    const id = window.setInterval(() => setNow(Date.now() + offsetMs), intervalMs)
    return () => window.clearInterval(id)
  }, [offsetMs, intervalMs])
  return now
}
