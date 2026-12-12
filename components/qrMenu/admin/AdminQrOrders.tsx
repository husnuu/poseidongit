'use client'

import Link from 'next/link'
import { ArrowUpRight, Bell, BellOff, Loader2, WifiOff } from 'lucide-react'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  DateStepper,
  PageHeader,
  Segmented,
  StatusDot,
  Tabs,
  formatTL,
  formatTime,
  istanbulToday,
  ui,
} from '@/components/staff/staffUi'
import {
  QR_LOCATION_KIND_LABELS,
  QR_ORDER_STATUS_LABELS,
  QR_PAYMENT_STATUS_LABELS,
  QR_REFUND_STATUS_LABELS,
  QR_STATION_LABELS,
  isQrLocationKind,
  type QrOrderStatus,
} from '@/lib/qrMenu/config'
import type { QrOrder, QrOrderEvent } from '@/lib/qrMenu/types'
import { waitTone } from '../ops/OrderTicket'
import { playChime, setSoundPreferred, soundPreferred, soundReady, unlockSound } from '../ops/sound'
import { diffOrders, minutesSince, useLivePoll, useNow } from '../ops/useLiveOrders'

type View = 'active' | 'completed' | 'cancelled' | 'issues'
type Duplicate = { oid: string; amount: number; createdAt: string; updatedAt: string; error: string | null; order: QrOrder | null }
type Payload = {
  view: View
  date: string
  orders: QrOrder[]
  duplicates: Duplicate[]
  counts: { active: number; refundPending: number; issues: number }
  serverTime: string
}
type Attempt = { oid: string; amount: number; status: string; error: string | null; createdAt: string }

const STATUS_STEPS: QrOrderStatus[] = ['new', 'preparing', 'ready', 'delivered']

const EVENT_LABELS: Record<string, string> = {
  created: 'Sepet onaylandı (ödeme bekleniyor)',
  payment_start: 'Ödeme sayfasına gidildi',
  payment_failed: 'Ödeme başarısız',
  payment_unverified: 'Ödeme doğrulanamadı',
  payment_duplicate: 'Mükerrer ödeme',
  payment_rejected: 'Ödeme reddedildi',
  paid: 'Ödeme onaylandı',
  status: 'Durum değişti',
  station_start: 'Hazırlık başladı',
  station_ready: 'İstasyon hazır',
  item_ready: 'Ürün hazır',
  item_unready: 'Ürün hazır işareti geri alındı',
  cancel: 'İptal edildi',
  refund: 'İade',
  refund_failed: 'İade başarısız',
}

const ROLE_LABEL: Record<string, string> = { bar: 'Bar', kitchen: 'Mutfak', service: 'Servis', manager: 'Yönetici', admin: 'Yönetici' }

function itemsText(o: QrOrder) {
  return o.items.map((i) => `${i.qty} × ${i.title}`).join(', ')
}

function locSub(o: QrOrder) {
  return [o.location.deck, o.location.kind && isQrLocationKind(o.location.kind) ? QR_LOCATION_KIND_LABELS[o.location.kind] : null].filter(Boolean).join(' · ')
}

export default function AdminQrOrders() {
  const today = istanbulToday()
  const [view, setView] = useState<View>('active')
  const [date, setDate] = useState(today)
  const url = `/api/admin/qr-menu/orders?view=${view}${view === 'completed' || view === 'cancelled' ? `&date=${date}` : ''}`
  const live = useLivePoll<Payload>(url, view === 'active' ? 3000 : 10000)
  const now = useNow(live.clockOffset)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<{ tone: 'bad' | 'info'; text: string } | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [cancelId, setCancelId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [history, setHistory] = useState<Record<string, { events: QrOrderEvent[]; attempts: Attempt[] } | 'loading'>>({})
  const [soundOn, setSoundOn] = useState(false)
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const prevActive = useRef<QrOrder[] | null>(null)

  const data = live.data && live.data.view === view ? live.data : null
  const orders = useMemo(() => data?.orders ?? [], [data])

  useEffect(() => {
    if (!soundPreferred()) return
    const arm = async () => setSoundOn(await unlockSound())
    window.addEventListener('pointerdown', arm, { once: true })
    return () => window.removeEventListener('pointerdown', arm)
  }, [])

  // Yeni sipariş: ses + vurgu (yalnızca Aktif sekmesinde).
  useEffect(() => {
    if (view !== 'active' || !data) return
    const { added } = diffOrders(prevActive.current, orders)
    prevActive.current = orders
    if (added.length === 0) return
    if (soundOn && soundReady()) playChime('new')
    const ids = added.map((o) => o.id)
    setFlash((s) => new Set([...s, ...ids]))
    window.setTimeout(() => setFlash((s) => new Set([...s].filter((id) => !ids.includes(id)))), 12_000)
  }, [data, orders, view, soundOn])

  useEffect(() => {
    if (view !== 'active') prevActive.current = null
  }, [view])

  const post = useCallback(
    async (path: string, body: Record<string, unknown>, key: string, okText?: string) => {
      setBusy(key)
      setMessage(null)
      try {
        const res = await fetch(path, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        const d = await res.json().catch(() => ({}))
        if (!res.ok) setMessage({ tone: 'bad', text: d.message || d.error || 'İşlem yapılamadı.' })
        else if (okText || d.message) setMessage({ tone: 'info', text: d.message || okText })
        await live.refresh()
        return res.ok
      } catch {
        setMessage({ tone: 'bad', text: 'Bağlantı yok: işlem gönderilemedi.' })
        return false
      } finally {
        setBusy(null)
      }
    },
    [live],
  )

  const orderAction = (o: QrOrder, body: Record<string, unknown>, okText?: string) =>
    post(`/api/admin/qr-menu/orders/${o.id}`, body, `${o.id}:${String(body.action)}:${String(body.to ?? body.method ?? '')}`, okText)

  const toggleHistory = async (o: QrOrder) => {
    if (openId === o.id) return setOpenId(null)
    setOpenId(o.id)
    setHistory((h) => ({ ...h, [o.id]: 'loading' }))
    try {
      const res = await fetch(`/api/admin/qr-menu/orders/${o.id}`, { credentials: 'include', cache: 'no-store' })
      const d = await res.json()
      setHistory((h) => ({ ...h, [o.id]: { events: d.events ?? [], attempts: d.attempts ?? [] } }))
    } catch {
      setHistory((h) => {
        const next = { ...h }
        delete next[o.id]
        return next
      })
    }
  }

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

  const counts = data?.counts ?? live.data?.counts
  const tabBadge = (n?: number, tone: 'muted' | 'bad' = 'muted') =>
    n ? <span className={`ml-1 rounded px-1.5 text-[12px] tabular-nums ${tone === 'bad' ? 'bg-rose-50 text-rose-700' : 'bg-[#eef0f3] text-[#3b4149]'}`}>{n}</span> : undefined

  const historyRow = (o: QrOrder, colSpan: number) =>
    openId === o.id && (
      <tr>
        <td colSpan={colSpan} className="bg-[#fafbfc] px-3 py-3 first:pl-3">
          <OrderHistory order={o} data={history[o.id]} />
        </td>
      </tr>
    )

  const cancelForm = (o: QrOrder) => (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={async (e) => {
        e.preventDefault()
        const ok = await orderAction(o, { action: 'cancel', reason: cancelReason }, `#${o.orderNo} iptal edildi. İade “İptal ve iade” sekmesinden yapılır.`)
        if (ok) {
          setCancelId(null)
          setCancelReason('')
        }
      }}
    >
      <label className="min-w-[260px] flex-1">
        <span className={ui.label}>İptal nedeni</span>
        <input className={ui.input} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} maxLength={200} required autoFocus placeholder="Örn. ürün kalmadı, misafir vazgeçti" />
      </label>
      <button type="submit" disabled={!cancelReason.trim() || busy !== null} className={`${ui.btnPrimary} bg-rose-600 hover:bg-rose-700`}>
        Siparişi iptal et
      </button>
      <button type="button" onClick={() => setCancelId(null)} className={ui.btnGhost}>
        Vazgeç
      </button>
      <p className="w-full text-[13px] text-[#646b75]">İptal, ödemeyi otomatik iade etmez. Sipariş “İade bekliyor” olarak işaretlenir; iadeyi ayrıca yaparsınız.</p>
    </form>
  )

  const cancelRow = (o: QrOrder, colSpan: number) =>
    cancelId === o.id && (
      <tr>
        <td colSpan={colSpan} className="bg-[#fff8f8] px-3 py-3 first:pl-3">
          {cancelForm(o)}
        </td>
      </tr>
    )

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="QR menü siparişleri"
        subtitle="Ödemesi banka tarafından onaylanan siparişler burada canlı görünür. Durumu tek dokunuşla değiştirin."
        right={
          <>
            <button type="button" onClick={toggleSound} className={ui.btnGhost}>
              {soundOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
              {soundOn ? 'Ses açık' : 'Sesli bildirimi aç'}
            </button>
            <a href="/siparis" target="_blank" rel="noopener noreferrer" className={ui.btnGhost}>
              Bar / mutfak ekranı <ArrowUpRight className="h-4 w-4" />
            </a>
          </>
        }
      />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e9ebee]">
        <Tabs<View>
          value={view}
          onChange={(v) => {
            setView(v)
            setOpenId(null)
            setCancelId(null)
            setMessage(null)
          }}
          tabs={[
            { value: 'active', label: 'Aktif', badge: tabBadge(counts?.active) },
            { value: 'completed', label: 'Tamamlanan' },
            { value: 'cancelled', label: 'İptal ve iade', badge: tabBadge(counts?.refundPending, 'bad') },
            { value: 'issues', label: 'Ödeme sorunları', badge: tabBadge(counts?.issues, 'bad') },
          ]}
        />
        <p className="pb-2 text-[13px] text-[#646b75]">
          {live.offline ? (
            <span className="inline-flex items-center gap-1.5 text-rose-600">
              <WifiOff className="h-4 w-4" /> Bağlantı yok, yeniden deneniyor
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" aria-hidden /> Canlı
            </span>
          )}
        </p>
      </div>

      {(view === 'completed' || view === 'cancelled') && <DateStepper date={date} today={today} onChange={setDate} maxDate={today} />}
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      {live.error && <Alert>{live.error}</Alert>}
      {!data && !live.error && (
        <p className="flex items-center gap-2 py-8 text-sm text-[#646b75]">
          <Loader2 className="h-4 w-4 animate-spin" /> Yükleniyor…
        </p>
      )}

      {data && view === 'active' && (
        orders.length === 0 ? (
          <p className="border-b border-[#e9ebee] py-10 text-center text-[15px] text-[#646b75]">Aktif sipariş yok.</p>
        ) : (
          <ul className="divide-y divide-[#e9ebee] border-y border-[#e9ebee]">
            {orders.map((o) => {
              const min = minutesSince(o.paidAt, now)
              const tone = waitTone(min)
              return (
                <li key={o.id} className={`py-4 transition-colors ${flash.has(o.id) ? 'bg-[#f2f7fc]' : ''}`} data-testid="admin-active-order">
                  <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                    <div className="min-w-[240px] flex-1">
                      <p className="flex flex-wrap items-baseline gap-x-2 text-[15px]">
                        <span className="font-semibold tabular-nums">#{o.orderNo}</span>
                        <span className="text-[#646b75]">{formatTime(o.paidAt)}</span>
                        <span className={`font-semibold tabular-nums ${tone === 'late' ? 'text-rose-600' : tone === 'warn' ? 'text-amber-700' : 'text-[#646b75]'}`}>{min} dk</span>
                      </p>
                      <p className="mt-0.5 text-[17px] font-semibold">{o.location.name}</p>
                      {locSub(o) && <p className="text-[13px] text-[#646b75]">{locSub(o)}</p>}
                      <ul className="mt-2 space-y-0.5 text-[14px]">
                        {o.items.map((i) => (
                          <li key={i.id} className={i.readyAt ? 'text-[#16191d]' : 'text-[#3b4149]'}>
                            <span className="font-medium tabular-nums">{i.qty} ×</span> {i.title}
                            {i.note && <span className="text-amber-700"> · “{i.note}”</span>}
                            <span className="ml-2 text-[12px] text-[#8a919a]">
                              {QR_STATION_LABELS[i.station]}
                              {i.readyAt ? ' · hazır' : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {o.note && <p className="mt-2 text-[14px] text-amber-800">Not: {o.note}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <p className="text-[17px] font-semibold tabular-nums">{formatTL(o.total)}</p>
                      <StatusDot tone="good">{QR_PAYMENT_STATUS_LABELS[o.paymentStatus]}</StatusDot>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <Segmented<QrOrderStatus>
                      fit
                      size="sm"
                      value={o.status}
                      onChange={(to) => to !== o.status && orderAction(o, { action: 'status', to })}
                      options={STATUS_STEPS.map((s) => ({
                        value: s,
                        label: busy === `${o.id}:status:${s}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : QR_ORDER_STATUS_LABELS[s],
                      }))}
                    />
                    <button type="button" onClick={() => toggleHistory(o)} className={ui.btnGhost}>
                      {openId === o.id ? 'Geçmişi gizle' : 'Geçmiş'}
                    </button>
                    <button type="button" onClick={() => setCancelId(cancelId === o.id ? null : o.id)} className={`${ui.btnGhost} hover:text-rose-600`}>
                      İptal et
                    </button>
                  </div>
                  {openId === o.id && (
                    <div className="mt-3 rounded-md bg-[#fafbfc] p-3">
                      <OrderHistory order={o} data={history[o.id]} />
                    </div>
                  )}
                  {cancelId === o.id && <div className="mt-3 rounded-md bg-[#fff8f8] p-3">{cancelForm(o)}</div>}
                </li>
              )
            })}
          </ul>
        )
      )}

      {data && view === 'completed' && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-[14px]">
            <thead className="border-b border-[#e9ebee]">
              <tr>
                <th className={ui.th}>No</th>
                <th className={ui.th}>Ödeme</th>
                <th className={ui.th}>Konum</th>
                <th className={ui.th}>Ürünler</th>
                <th className={`${ui.th} ${ui.num}`}>Tutar</th>
                <th className={`${ui.th} ${ui.num}`}>Hazırlama</th>
                <th className={`${ui.th} ${ui.num}`}>Teslim</th>
                <th className={ui.th} />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f2]">
              {orders.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#646b75]">Bu gün teslim edilen sipariş yok.</td>
                </tr>
              )}
              {orders.map((o) => (
                <Fragment key={o.id}>
                  <tr>
                    <td className={`${ui.td} font-semibold tabular-nums`}>#{o.orderNo}</td>
                    <td className={`${ui.td} tabular-nums`}>{formatTime(o.paidAt)}</td>
                    <td className={ui.td}>{o.location.name}</td>
                    <td className={`${ui.td} max-w-[320px] text-[#3b4149]`}>{itemsText(o)}</td>
                    <td className={`${ui.td} ${ui.num}`}>{formatTL(o.total)}</td>
                    <td className={`${ui.td} ${ui.num}`}>{durationMin(o.paidAt, o.readyAt)}</td>
                    <td className={`${ui.td} ${ui.num}`}>{formatTime(o.deliveredAt)}</td>
                    <td className={`${ui.td} whitespace-nowrap text-right`}>
                      <button type="button" onClick={() => toggleHistory(o)} className={ui.btnGhost}>Geçmiş</button>
                      <button type="button" onClick={() => setCancelId(cancelId === o.id ? null : o.id)} className={`${ui.btnGhost} hover:text-rose-600`}>İptal et</button>
                    </td>
                  </tr>
                  {historyRow(o, 8)}
                  {cancelRow(o, 8)}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && view === 'cancelled' && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-[14px]">
            <thead className="border-b border-[#e9ebee]">
              <tr>
                <th className={ui.th}>No</th>
                <th className={ui.th}>Konum</th>
                <th className={ui.th}>İptal</th>
                <th className={ui.th}>Neden</th>
                <th className={`${ui.th} ${ui.num}`}>Tutar</th>
                <th className={ui.th}>İade</th>
                <th className={ui.th} />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f2]">
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#646b75]">İptal edilen sipariş yok.</td>
                </tr>
              )}
              {orders.map((o) => {
                const needsRefund = o.paymentStatus === 'paid' && (o.refundStatus === 'pending' || o.refundStatus === 'failed')
                return (
                  <Fragment key={o.id}>
                    <tr>
                      <td className={`${ui.td} font-semibold tabular-nums`}>#{o.orderNo}</td>
                      <td className={ui.td}>{o.location.name}</td>
                      <td className={`${ui.td} whitespace-nowrap tabular-nums`}>
                        {o.cancelledAt ? `${new Date(o.cancelledAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' })} ${formatTime(o.cancelledAt)}` : '—'}
                      </td>
                      <td className={`${ui.td} max-w-[240px] text-[#3b4149]`}>{o.cancelReason}</td>
                      <td className={`${ui.td} ${ui.num}`}>{formatTL(o.total)}</td>
                      <td className={ui.td}>
                        {o.refundStatus === 'refunded' ? (
                          <StatusDot tone="good">
                            {QR_REFUND_STATUS_LABELS.refunded}
                            {o.refund.method === 'bank' ? ' · banka' : o.refund.method === 'cash' ? ' · elden' : ''}
                          </StatusDot>
                        ) : o.refundStatus === 'failed' ? (
                          <span title={o.refund.error ?? ''}>
                            <StatusDot tone="bad">{QR_REFUND_STATUS_LABELS.failed}</StatusDot>
                          </span>
                        ) : o.refundStatus === 'pending' ? (
                          <StatusDot tone="warn">{QR_REFUND_STATUS_LABELS.pending}</StatusDot>
                        ) : (
                          <span className="text-[#8a919a]">—</span>
                        )}
                        {o.refundStatus === 'failed' && o.refund.error && <p className="mt-0.5 text-[12px] text-rose-600">{o.refund.error}</p>}
                      </td>
                      <td className={`${ui.td} whitespace-nowrap text-right`}>
                        {needsRefund && (
                          <>
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => window.confirm(`#${o.orderNo} için ${formatTL(o.total)} karta iade edilsin mi? (Banka iptali / iadesi)`) && orderAction(o, { action: 'refund', method: 'bank' })}
                              className={ui.btnGhost}
                            >
                              {busy === `${o.id}:refund:bank` && <Loader2 className="h-4 w-4 animate-spin" />} Bankadan iade et
                            </button>
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => {
                                const note = window.prompt(`#${o.orderNo} elden iade edildi olarak işaretlensin. Not (isteğe bağlı):`, '')
                                if (note !== null) void orderAction(o, { action: 'refund', method: 'cash', note }, 'İade kaydedildi.')
                              }}
                              className={ui.btnGhost}
                            >
                              Elden iade edildi
                            </button>
                          </>
                        )}
                        <button type="button" onClick={() => toggleHistory(o)} className={ui.btnGhost}>Geçmiş</button>
                      </td>
                    </tr>
                    {historyRow(o, 7)}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && view === 'issues' && (
        <div className="space-y-8">
          <section>
            <h2 className={ui.sectionTitle}>Doğrulanamayan ödemeler</h2>
            <p className="mt-1 text-[14px] text-[#646b75]">
              Banka “onaylandı” dedi ama yanıtın imzası doğrulanamadı. Bu siparişler bar / mutfak ekranına düşmez. İş Bankası üye işyeri panelinde
              işlem numarasını kontrol edin: ödeme varsa onaylayın, yoksa reddedin.
            </p>
            <IssueTable
              rows={orders.map((o) => ({ key: o.id, order: o, oid: o.payment.oid, amount: o.total, at: o.createdAt, error: o.payment.error }))}
              empty="Doğrulama bekleyen ödeme yok."
              actions={(r) => (
                <>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => window.confirm('Banka panelinde bu ödemeyi gördünüz mü? Sipariş hazırlanmak üzere ekibe gönderilecek.') && orderAction(r.order!, { action: 'confirmPayment' }, 'Ödeme onaylandı, sipariş ekibe gönderildi.')}
                    className={ui.btnGhost}
                  >
                    Ödemeyi onayla
                  </button>
                  <button type="button" disabled={busy !== null} onClick={() => window.confirm('Bankada ödeme yok olarak işaretlensin mi?') && orderAction(r.order!, { action: 'rejectPayment' })} className={`${ui.btnGhost} hover:text-rose-600`}>
                    Ödeme yok
                  </button>
                </>
              )}
            />
          </section>
          <section>
            <h2 className={ui.sectionTitle}>Mükerrer çekimler</h2>
            <p className="mt-1 text-[14px] text-[#646b75]">Aynı sipariş için ikinci kez çekilen tutarlar (ör. müşteri iki sekmede ödedi). Sipariş bir kez hazırlanır; fazla çekim iade edilmelidir.</p>
            <IssueTable
              rows={(data.duplicates ?? []).map((d) => ({ key: d.oid, order: d.order, oid: d.oid, amount: d.amount, at: d.updatedAt, error: d.error }))}
              empty="Mükerrer çekim yok."
              actions={(r) => (
                <>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => window.confirm(`${formatTL(r.amount)} karta iade edilsin mi?`) && post(`/api/admin/qr-menu/payments/${encodeURIComponent(r.oid!)}`, { method: 'bank' }, `dup:${r.oid}`)}
                    className={ui.btnGhost}
                  >
                    Bankadan iade et
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => window.confirm('Bu tutar iade edildi olarak işaretlensin mi?') && post(`/api/admin/qr-menu/payments/${encodeURIComponent(r.oid!)}`, { method: 'manual' }, `dup:${r.oid}`)}
                    className={ui.btnGhost}
                  >
                    İade edildi
                  </button>
                </>
              )}
            />
          </section>
        </div>
      )}

      <p className="text-[13px] text-[#8a919a]">
        Konumlar ve QR kodlar için <Link href="/admin/qr-menu/konumlar" className="text-primary hover:underline">Konumlar ve QR kodlar</Link>, sipariş alımını kapatmak ve stok için{' '}
        <Link href="/admin/qr-menu/ayarlar" className="text-primary hover:underline">Stok ve ayarlar</Link>.
      </p>
    </div>
  )
}

function durationMin(a: string | null, b: string | null): string {
  if (!a || !b) return '—'
  const m = Math.round((Date.parse(b) - Date.parse(a)) / 60_000)
  return Number.isFinite(m) && m >= 0 ? `${m} dk` : '—'
}

type IssueRow = { key: string; order: QrOrder | null; oid: string | null; amount: number; at: string; error: string | null }

function IssueTable({ rows, empty, actions }: { rows: IssueRow[]; empty: string; actions: (r: IssueRow) => React.ReactNode }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[820px] text-[14px]">
        <thead className="border-b border-[#e9ebee]">
          <tr>
            <th className={ui.th}>Sipariş</th>
            <th className={ui.th}>Zaman</th>
            <th className={ui.th}>Konum</th>
            <th className={ui.th}>Banka işlem no (oid)</th>
            <th className={`${ui.th} ${ui.num}`}>Tutar</th>
            <th className={ui.th} />
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef0f2]">
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="py-6 text-center text-[#646b75]">{empty}</td>
            </tr>
          )}
          {rows.map((r) => (
            <tr key={r.key}>
              <td className={`${ui.td} tabular-nums`}>{r.order?.orderNo ? `#${r.order.orderNo}` : 'Numara yok'}</td>
              <td className={`${ui.td} whitespace-nowrap tabular-nums`}>
                {new Date(r.at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' })} {formatTime(r.at)}
              </td>
              <td className={ui.td}>
                {r.order?.location.name ?? '—'}
                {r.error && <p className="text-[12px] text-[#8a919a]">{r.error}</p>}
              </td>
              <td className={`${ui.td} font-mono text-[12px]`}>{r.oid ?? '—'}</td>
              <td className={`${ui.td} ${ui.num}`}>{formatTL(r.amount)}</td>
              <td className={`${ui.td} whitespace-nowrap text-right`}>{actions(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function OrderHistory({ order, data }: { order: QrOrder; data: { events: QrOrderEvent[]; attempts: Attempt[] } | 'loading' | undefined }) {
  if (!data || data === 'loading') {
    return (
      <p className="flex items-center gap-2 text-[13px] text-[#646b75]">
        <Loader2 className="h-4 w-4 animate-spin" /> Geçmiş yükleniyor…
      </p>
    )
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <div>
        <p className="mb-1.5 text-[13px] font-medium text-[#3b4149]">Durum geçmişi</p>
        <table className="w-full text-[13px]">
          <tbody className="divide-y divide-[#eef0f2]">
            {data.events.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap py-1.5 pr-3 tabular-nums text-[#646b75]">{formatTime(e.at)}</td>
                <td className="py-1.5 pr-3">
                  {EVENT_LABELS[e.action] ?? e.action}
                  {e.toStatus && e.action === 'status' && `: ${QR_ORDER_STATUS_LABELS[e.toStatus as QrOrderStatus] ?? e.toStatus}`}
                  {e.detail && <span className="text-[#646b75]"> · {e.detail}</span>}
                </td>
                <td className="whitespace-nowrap py-1.5 text-right text-[#646b75]">
                  {e.actorType === 'customer' ? 'Müşteri' : e.actorType === 'system' ? e.actorName ?? 'Sistem' : `${e.actorName ?? ''}${e.actorRole ? ` (${ROLE_LABEL[e.actorRole] ?? e.actorRole})` : ''}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="text-[13px]">
        <p className="mb-1.5 font-medium text-[#3b4149]">Ödeme</p>
        <p className="text-[#646b75]">Onay kodu: {order.payment.authCode ?? '—'}</p>
        <ul className="mt-1.5 space-y-1">
          {data.attempts.map((a) => (
            <li key={a.oid} className="font-mono text-[12px] text-[#646b75]">
              {a.oid} · {a.status}
              {a.error ? ` · ${a.error}` : ''}
            </li>
          ))}
        </ul>
        {order.refundStatus !== 'none' && (
          <p className="mt-2 text-[#646b75]">
            İade: {QR_REFUND_STATUS_LABELS[order.refundStatus]}
            {order.refund.by ? ` · ${order.refund.by}` : ''}
            {order.refund.note ? ` · ${order.refund.note}` : ''}
          </p>
        )}
      </div>
    </div>
  )
}
