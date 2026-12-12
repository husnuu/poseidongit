'use client'

import { Bell, BellOff, Loader2, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, StaffHeader, StaffLoginScreen, formatTime, ui } from '@/components/staff/staffUi'
import { QR_OPS_ROLE_LABELS, QR_STATION_LABELS, type QrOpsRole, type QrStation } from '@/lib/qrMenu/config'
import type { QrOrder } from '@/lib/qrMenu/types'
import { ServiceTicket, StationTicket, type TicketAction } from './OrderTicket'
import StockList from './StockList'
import { ConciergeBoard, type ConciergeAction, type ConciergePayload } from '@/components/onboard/ops/ConciergeBoard'
import { CONCIERGE_STAFF_LABELS } from '@/lib/onboard/config'
import type { ConciergeRequest } from '@/lib/onboard/types'
import { playChime, setSoundPreferred, soundPreferred, soundReady, unlockSound } from './sound'
import { diffOrders, useLivePoll, useNow } from './useLiveOrders'

type Me = { role: QrOpsRole; name: string; stations: QrStation[] }
type Tab = 'bar' | 'kitchen' | 'service' | 'concierge' | 'stock'
type OrdersPayload = { orders: QrOrder[]; recentDelivered: QrOrder[]; serverTime: string }

const TAB_LABEL: Record<Tab, string> = { bar: 'Bar', kitchen: 'Mutfak', service: 'Servis', concierge: 'Concierge', stock: 'Stok' }
const TAB_KEY = 'poseidon-qr-ops-tab'

function tabsFor(role: QrOpsRole): Tab[] {
  if (role === 'bar') return ['bar', 'stock']
  if (role === 'kitchen') return ['kitchen', 'stock']
  if (role === 'service') return ['service', 'concierge']
  return ['bar', 'kitchen', 'service', 'concierge', 'stock']
}

export default function OpsApp() {
  const [me, setMe] = useState<Me | null>(null)
  const [checking, setChecking] = useState(true)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const loadMe = useCallback(async () => {
    try {
      const res = await fetch('/api/qr-menu/ops/me', { cache: 'no-store', credentials: 'include' })
      setMe(res.ok ? await res.json() : null)
    } catch {
      setMe(null)
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    void loadMe()
  }, [loadMe])

  const login = async (email: string, password: string) => {
    setSubmitting(true)
    setLoginError(null)
    try {
      const res = await fetch('/api/qr-menu/ops/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setLoginError(data.error || 'Giriş yapılamadı.')
        return
      }
      await loadMe()
    } catch {
      setLoginError('Bağlantı yok.')
    } finally {
      setSubmitting(false)
    }
  }

  const logout = async () => {
    await fetch('/api/qr-menu/ops/logout', { method: 'POST', credentials: 'include' }).catch(() => null)
    setMe(null)
  }

  if (checking) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center text-[#646b75]">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    )
  }
  if (!me) {
    return (
      <StaffLoginScreen
        panelLabel="Sipariş ekranı"
        title="Bar, mutfak ve servis"
        subtitle="QR menü siparişleri. Personel hesabınızla ya da yönetim paneli hesabıyla giriş yapın."
        error={loginError}
        submitting={submitting}
        onSubmit={login}
      />
    )
  }
  return <OpsBoard me={me} onLogout={logout} onUnauthorized={() => setMe(null)} />
}

function OpsBoard({ me, onLogout, onUnauthorized }: { me: Me; onLogout: () => void; onUnauthorized: () => void }) {
  const tabs = tabsFor(me.role)
  const [tab, setTab] = useState<Tab>(tabs[0])
  const live = useLivePoll<OrdersPayload>('/api/qr-menu/ops/orders')
  // Concierge talepleri (garson çağır, masa temizliği …): servis ve yönetici görür; sekme kapalıyken de dinlenir.
  const concierge = useLivePoll<ConciergePayload>(tabs.includes('concierge') ? '/api/onboard/ops/concierge' : null)
  const prevRequests = useRef<ConciergeRequest[] | null>(null)
  const now = useNow(live.clockOffset)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState<string | null>(null)
  const [soundOn, setSoundOn] = useState(false)
  const prevOrders = useRef<QrOrder[] | null>(null)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(TAB_KEY) as Tab | null
      if (saved && tabs.includes(saved)) setTab(saved)
    } catch {
      /* no-op */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const changeTab = (t: Tab) => {
    setTab(t)
    try {
      window.localStorage.setItem(TAB_KEY, t)
    } catch {
      /* no-op */
    }
  }

  useEffect(() => {
    if (live.unauthorized) onUnauthorized()
  }, [live.unauthorized, onUnauthorized])

  // Ses: tercih açıksa ilk dokunuşta etkinleşir.
  useEffect(() => {
    if (!soundPreferred()) return
    const arm = async () => setSoundOn(await unlockSound())
    window.addEventListener('pointerdown', arm, { once: true })
    return () => window.removeEventListener('pointerdown', arm)
  }, [])
  const toggleSound = async () => {
    if (soundOn) {
      setSoundOn(false)
      setSoundPreferred(false)
      return
    }
    const ok = await unlockSound()
    setSoundPreferred(true)
    setSoundOn(ok)
    if (ok) playChime('new')
  }

  const orders = useMemo(() => live.data?.orders ?? [], [live.data])

  // Yeni sipariş / yeni hazır olan: ses + vurgu + başlıkta sayı.
  useEffect(() => {
    if (!live.data) return
    const { added, becameReady } = diffOrders(prevOrders.current, orders)
    prevOrders.current = orders
    const myStations = me.stations
    const relevantNew = added.filter((o) => me.role === 'service' || o.items.some((i) => myStations.includes(i.station)))
    const relevantReady = me.role === 'service' || me.role === 'manager' ? becameReady : []
    const ids = [...relevantNew, ...relevantReady].map((o) => o.id)
    if (ids.length === 0) return
    setFlash((s) => new Set([...s, ...ids]))
    window.setTimeout(() => setFlash((s) => new Set([...s].filter((id) => !ids.includes(id)))), 12_000)
    if (relevantNew.length && me.role !== 'service') {
      if (soundReady() && soundOn) playChime('new')
      const o = relevantNew[0]
      setToast(`Yeni sipariş #${o.orderNo ?? ''} · ${o.location.name}${relevantNew.length > 1 ? ` (+${relevantNew.length - 1})` : ''}`)
    } else if (relevantReady.length) {
      if (soundReady() && soundOn) playChime('ready')
      const o = relevantReady[0]
      setToast(`Teslime hazır #${o.orderNo ?? ''} · ${o.location.name}`)
    }
  }, [live.data, orders, me.role, me.stations, soundOn])

  useEffect(() => {
    if (!concierge.data) return
    const list = concierge.data.requests
    const prev = prevRequests.current
    prevRequests.current = list
    if (!prev) return
    const known = new Set(prev.map((r) => r.id))
    const added = list.filter((r) => !known.has(r.id))
    if (!added.length) return
    const ids = added.map((r) => r.id)
    setFlash((s) => new Set([...s, ...ids]))
    window.setTimeout(() => setFlash((s) => new Set([...s].filter((id) => !ids.includes(id)))), 15_000)
    if (soundReady() && soundOn) playChime('new')
    const r = added[0]
    setToast(`Concierge: ${CONCIERGE_STAFF_LABELS[r.service]} · ${r.location.name}${added.length > 1 ? ` (+${added.length - 1})` : ''}`)
  }, [concierge.data, soundOn])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 8000)
    return () => window.clearTimeout(t)
  }, [toast])

  const stationQueue = useCallback(
    (station: QrStation) => orders.filter((o) => o.stations[station] && o.stations[station] !== 'ready'),
    [orders],
  )
  const stationDone = useCallback(
    (station: QrStation) => orders.filter((o) => o.stations[station] === 'ready').sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1)),
    [orders],
  )
  const readyForService = orders.filter((o) => o.status === 'ready').sort((a, b) => ((a.readyAt ?? '') > (b.readyAt ?? '') ? 1 : -1))
  const inProgress = orders.filter((o) => o.status !== 'ready')

  // Başlık: bekleyen iş sayısı (sekme arka plandayken de görünür).
  const conciergeOpen = concierge.data?.requests.length ?? 0
  const pendingCount =
    (tab === 'bar' || tab === 'kitchen' ? stationQueue(tab).length : tab === 'service' ? readyForService.length : 0) + conciergeOpen
  useEffect(() => {
    document.title = pendingCount > 0 ? `(${pendingCount}) Sipariş ekranı` : 'Sipariş ekranı'
  }, [pendingCount])

  const act = async (order: QrOrder, a: TicketAction) => {
    const key = `${order.id}:${a.action === 'item' ? `item:${a.itemId}` : a.action}`
    setBusyKey(key)
    setActionError(null)
    try {
      const res = await fetch(`/api/qr-menu/ops/orders/${order.id}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(a),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) return onUnauthorized()
      if (!res.ok) {
        setActionError(data.error || 'İşlem yapılamadı.')
      }
      await live.refresh()
    } catch {
      setActionError('Bağlantı yok: işlem gönderilemedi. Bağlantı gelince tekrar dokunun.')
    } finally {
      setBusyKey(null)
    }
  }

  const actConcierge = async (r: ConciergeRequest, a: ConciergeAction) => {
    setBusyKey(`${r.id}:${a}`)
    setActionError(null)
    try {
      const res = await fetch(`/api/onboard/ops/concierge/${r.id}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: a }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) return onUnauthorized()
      if (!res.ok) setActionError(data.error || 'İşlem yapılamadı.')
      await concierge.refresh()
    } catch {
      setActionError('Bağlantı yok: işlem gönderilemedi. Bağlantı gelince tekrar dokunun.')
    } finally {
      setBusyKey(null)
    }
  }

  const grid = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'

  return (
    <div className={ui.page} style={{ fontFamily: 'var(--font-family)' }}>
      <StaffHeader
        panelLabel={`Sipariş ekranı · ${QR_OPS_ROLE_LABELS[me.role]}`}
        userName={me.name}
        onLogout={onLogout}
        tabs={tabs.map((t) => ({
          value: t,
          label: TAB_LABEL[t],
          badge:
            t === 'stock' ? undefined : t === 'concierge' ? (
              <span className={`ml-1 rounded px-1.5 text-[12px] tabular-nums ${conciergeOpen ? 'bg-rose-600 text-white' : 'bg-[#eef0f3] text-[#3b4149]'}`}>
                {conciergeOpen}
              </span>
            ) : (
              <span className="ml-1 rounded bg-[#eef0f3] px-1.5 text-[12px] tabular-nums text-[#3b4149]">
                {t === 'service' ? readyForService.length : stationQueue(t as QrStation).length}
              </span>
            ),
        }))}
        tab={tab}
        onTab={changeTab}
      />

      <div className="mx-auto max-w-[1600px] px-4 py-4 sm:px-6">
        {/* Tek satır, sabit yükseklik: ilk dokunuşta ses açılınca hiçbir şey kaymasın (yanlış butona basılmasın). */}
        <div className="flex h-9 items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-[13px] text-[#646b75]">
            {live.offline ? (
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium text-rose-600">
                <WifiOff className="h-4 w-4 shrink-0" /> Bağlantı yok · son güncelleme {live.updatedAt ? formatTime(new Date(live.updatedAt).toISOString()) : '—'} · yeniden deneniyor
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500" aria-hidden />
                <span>
                  Canlı<span className="hidden sm:inline"> · birkaç saniyede bir güncellenir</span>
                </span>
              </span>
            )}
          </p>
          {tab !== 'stock' && (
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              className={`inline-flex h-9 w-[112px] shrink-0 items-center justify-center gap-1.5 rounded-md border text-[14px] font-medium transition-colors ${
                soundOn ? 'border-transparent text-[#646b75] hover:bg-[#f1f3f5]' : 'border-[#d4d8dd] bg-white text-[#16191d] hover:bg-[#f6f7f9]'
              }`}
            >
              {soundOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
              {soundOn ? 'Ses açık' : 'Ses kapalı'}
            </button>
          )}
        </div>

        {toast && (
          <div className="sticky top-16 z-20 mt-3 rounded-md bg-[#16191d] px-4 py-3 text-[15px] font-medium text-white shadow-lg" role="status" data-testid="ops-toast">
            {toast}
          </div>
        )}
        {(actionError || live.error || (tab === 'concierge' && concierge.error)) && (
          <div className="mt-3">
            <Alert>{actionError || live.error || concierge.error}</Alert>
          </div>
        )}

        {!live.data && !live.error && (
          <p className="mt-10 flex items-center justify-center gap-2 text-[#646b75]">
            <Loader2 className="h-5 w-5 animate-spin" /> Siparişler yükleniyor…
          </p>
        )}

        {live.data && (tab === 'bar' || tab === 'kitchen') && (
          <>
            <h2 className="mt-5 text-[15px] font-semibold">
              {QR_STATION_LABELS[tab]} · hazırlanacak <span className="tabular-nums text-[#646b75]">{stationQueue(tab).length}</span>
            </h2>
            {stationQueue(tab).length === 0 ? (
              <p className="mt-3 border-y border-[#e9ebee] py-10 text-center text-[15px] text-[#646b75]">Bekleyen sipariş yok.</p>
            ) : (
              <div className={`mt-3 ${grid}`}>
                {stationQueue(tab).map((o) => (
                  <StationTicket key={o.id} order={o} station={tab} now={now} flash={flash.has(o.id)} busyKey={busyKey} onAction={act} />
                ))}
              </div>
            )}
            {stationDone(tab).length > 0 && (
              <details className="mt-8 border-t border-[#e9ebee] pt-4">
                <summary className="cursor-pointer text-[14px] font-medium text-[#3b4149]">
                  Hazırlandı, serviste bekliyor ({stationDone(tab).length}) · yanlış işaretlediyseniz ürüne dokunup geri alın
                </summary>
                <div className={`mt-3 ${grid}`}>
                  {stationDone(tab).map((o) => (
                    <StationTicket key={o.id} order={o} station={tab} now={now} busyKey={busyKey} onAction={act} compact />
                  ))}
                </div>
              </details>
            )}
          </>
        )}

        {live.data && tab === 'service' && (
          <>
            <h2 className="mt-5 text-[15px] font-semibold">
              Teslime hazır <span className="tabular-nums text-[#646b75]">{readyForService.length}</span>
            </h2>
            {readyForService.length === 0 ? (
              <p className="mt-3 border-y border-[#e9ebee] py-8 text-center text-[15px] text-[#646b75]">Teslim edilecek sipariş yok.</p>
            ) : (
              <div className={`mt-3 ${grid}`}>
                {readyForService.map((o) => (
                  <ServiceTicket key={o.id} order={o} now={now} flash={flash.has(o.id)} busyKey={busyKey} onAction={act} canForceDeliver={me.role === 'manager'} />
                ))}
              </div>
            )}
            <h2 className="mt-8 text-[15px] font-semibold">
              Hazırlanıyor <span className="tabular-nums text-[#646b75]">{inProgress.length}</span>
            </h2>
            {inProgress.length === 0 ? (
              <p className="mt-3 text-[14px] text-[#646b75]">—</p>
            ) : (
              <div className={`mt-3 ${grid}`}>
                {inProgress.map((o) => (
                  <ServiceTicket key={o.id} order={o} now={now} flash={flash.has(o.id)} busyKey={busyKey} onAction={act} canForceDeliver={me.role === 'manager'} />
                ))}
              </div>
            )}
            {(live.data.recentDelivered ?? []).length > 0 && (
              <section className="mt-8 border-t border-[#e9ebee] pt-4">
                <h2 className="text-[14px] font-medium text-[#3b4149]">Son 30 dakikada teslim edilenler</h2>
                <ul className="mt-2 divide-y divide-[#eef0f2] text-[14px]">
                  {live.data.recentDelivered.map((o) => (
                    <li key={o.id} className="flex flex-wrap justify-between gap-2 py-2">
                      <span>
                        <span className="font-semibold tabular-nums">#{o.orderNo}</span> · {o.location.name}
                      </span>
                      <span className="tabular-nums text-[#646b75]">{formatTime(o.deliveredAt)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        {tab === 'concierge' &&
          (concierge.data ? (
            <ConciergeBoard data={concierge.data} now={now} flash={flash} busyKey={busyKey} onAction={actConcierge} />
          ) : (
            !concierge.error && (
              <p className="mt-10 flex items-center justify-center gap-2 text-[#646b75]">
                <Loader2 className="h-5 w-5 animate-spin" /> Talepler yükleniyor…
              </p>
            )
          ))}

        {tab === 'stock' && (
          <div className="mt-5 max-w-3xl">
            <h2 className="text-[15px] font-semibold">Stok</h2>
            <p className="mt-1 text-[14px] text-[#646b75]">
              Tükenen ürünü kapatın: QR menüde “Tükendi” görünür ve sipariş edilemez. Fiyat ve ürün bilgileri Sanity Studio’dan değişir.
            </p>
            <div className="mt-4">
              <StockList showStation={me.role === 'manager'} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
