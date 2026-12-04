'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, RefreshCw, Search } from 'lucide-react'
import type { StaffBookingView } from '@/lib/staff/bookingMoney'
import BookingCheckCard from '@/components/checkin/BookingCheckCard'
import { Alert, DateStepper, MealText, Segmented, StatusDot, formatTL, formatTime, ui } from '@/components/staff/staffUi'

type Filter = 'all' | 'waiting' | 'boarded' | 'unpaid'

/** Günün yolcuları: sefer filtresi, arama, bindi / bekliyor / ödeme eksik. */
export default function PassengerList({
  today,
  refreshKey,
  onAction,
  onUnauthorized,
}: {
  today: string
  refreshKey: number
  onAction: (body: Record<string, unknown>) => Promise<{ booking?: StaffBookingView; error?: string }>
  onUnauthorized: () => void
}) {
  const [date, setDate] = useState(today)
  const [list, setList] = useState<StaffBookingView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [trip, setTrip] = useState('all')
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [boardedNowId, setBoardedNowId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/checkin/day?date=${date}&basis=tour`, { credentials: 'include' })
      if (res.status === 401) {
        onUnauthorized()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Liste yüklenemedi.')
        return
      }
      setList(Array.isArray(data.bookings) ? data.bookings : [])
    } catch {
      setError('Bağlantı hatası.')
    } finally {
      setLoading(false)
    }
  }, [date, onUnauthorized])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  const trips = useMemo(() => {
    const map = new Map<string, { key: string; label: string; pax: number; boarded: number }>()
    for (const b of list) {
      const key = `${b.tourId}|${b.time ?? ''}`
      const cur = map.get(key) ?? { key, label: `${b.time ? `${b.time} · ` : ''}${b.tourTitle}`, pax: 0, boarded: 0 }
      cur.pax += b.pax
      if (b.checkedInAt) cur.boarded += b.pax
      map.set(key, cur)
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, 'tr'))
  }, [list])

  const shown = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase('tr-TR')
    return list
      .filter((b) => trip === 'all' || `${b.tourId}|${b.time ?? ''}` === trip)
      .filter((b) => {
        const unpaid = b.money.balance > 0 || b.status === 'pending'
        if (filter === 'boarded') return !!b.checkedInAt
        if (filter === 'waiting') return !b.checkedInAt
        if (filter === 'unpaid') return unpaid
        return true
      })
      .filter((b) => !needle || `${b.customerName} ${b.reference} ${b.phone}`.toLocaleLowerCase('tr-TR').includes(needle))
      .sort((a, b) => Number(!!a.checkedInAt) - Number(!!b.checkedInAt) || a.customerName.localeCompare(b.customerName, 'tr'))
  }, [list, trip, filter, q])

  const totals = useMemo(() => {
    const scope = list.filter((b) => trip === 'all' || `${b.tourId}|${b.time ?? ''}` === trip)
    return {
      pax: scope.reduce((s, b) => s + b.pax, 0),
      boarded: scope.reduce((s, b) => s + (b.checkedInAt ? b.pax : 0), 0),
      unpaid: scope.filter((b) => b.money.balance > 0 || b.status === 'pending').length,
    }
  }, [list, trip])

  const open = list.find((b) => b.id === openId) ?? null

  const act = async (body: Record<string, unknown>): Promise<string | null> => {
    const r = await onAction(body)
    if (r.error) return r.error
    if (r.booking) {
      setList((prev) => prev.map((b) => (b.id === r.booking!.id ? r.booking! : b)))
      setBoardedNowId(body.action !== 'undo' && r.booking.checkedInAt ? r.booking.id : null)
    }
    return null
  }

  const pct = totals.pax ? Math.round((totals.boarded / totals.pax) * 100) : 0

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateStepper date={date} today={today} onChange={setDate} />
        <div className="flex items-center gap-4 text-sm">
          <span className="text-[#646b75]">
            <span className="text-lg font-semibold tabular-nums text-[#16191d]">{totals.boarded}</span>/{totals.pax} bindi
          </span>
          {totals.unpaid > 0 && <span className="font-medium text-rose-600">{totals.unpaid} ödeme eksik</span>}
          <button type="button" onClick={() => void load()} className={ui.iconBtn} aria-label="Yenile">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-[#eef0f3]" aria-hidden>
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
      </div>

      <div className="flex flex-wrap gap-2">
        {trips.length > 1 && (
          <select value={trip} onChange={(e) => setTrip(e.target.value)} className={`${ui.input} w-full sm:w-auto sm:max-w-[320px]`} aria-label="Sefer">
            <option value="all">Tüm seferler</option>
            {trips.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label} ({t.boarded}/{t.pax})
              </option>
            ))}
          </select>
        )}
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9aa1a9]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="İsim, kod veya telefon" className={`${ui.input} pl-9`} />
        </div>
        <Segmented<Filter>
          fit
          className="w-full sm:w-auto"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Tümü' },
            { value: 'waiting', label: 'Bekleyen' },
            { value: 'boarded', label: 'Bindi' },
            { value: 'unpaid', label: 'Ödeme eksik' },
          ]}
        />
      </div>

      {error && <Alert>{error}</Alert>}

      {loading && list.length === 0 ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-5 w-5 animate-spin text-[#8a919a]" />
        </div>
      ) : shown.length === 0 ? (
        <p className="border-t border-[#e9ebee] py-12 text-center text-sm text-[#646b75]">Gösterilecek yolcu yok.</p>
      ) : (
        <ul className="divide-y divide-[#e9ebee] border-y border-[#e9ebee]">
          {shown.map((b) => {
            const unpaid = b.money.balance > 0 || b.status === 'pending'
            const due = b.money.balance > 0 ? b.money.balance : b.money.total
            return (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => {
                    setBoardedNowId(null)
                    setOpenId(b.id)
                  }}
                  className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-4 rounded-md px-2 py-3 text-left transition-colors hover:bg-[#f6f7f9]"
                >
                  <span className="w-8 shrink-0 text-center">
                    <span className={`block text-lg font-semibold leading-none tabular-nums ${b.checkedInAt ? 'text-[#9aa1a9]' : ''}`}>{b.pax}</span>
                    <span className="text-[11px] text-[#8a919a]">kişi</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-medium ${b.checkedInAt ? 'text-[#646b75]' : ''}`}>{b.customerName}</span>
                    <span className="block truncate text-[13px] text-[#646b75]">
                      <span className="font-mono">{b.reference}</span>
                      {b.time ? ` · ${b.time}` : ''} · {b.tourTitle} · {b.money.sellerName}
                    </span>
                    {b.meals.length > 0 && (
                      <span className="mt-0.5 block text-[13px] text-[#646b75]">
                        <MealText meals={b.meals} />
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-right">
                    {b.checkedInAt ? (
                      <StatusDot tone="good">Bindi {formatTime(b.checkedInAt)}</StatusDot>
                    ) : unpaid ? (
                      <StatusDot tone="bad">Kalan {formatTL(due)}</StatusDot>
                    ) : (
                      <StatusDot tone="muted">Bekliyor</StatusDot>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0d1117]/60 p-3 sm:items-center" role="dialog" aria-modal onClick={() => setOpenId(null)}>
          <div className="max-h-[94dvh] w-full max-w-lg overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <BookingCheckCard
              key={`${open.id}-${open.money.balance}-${open.checkedInAt ?? ''}`}
              booking={open}
              today={today}
              justBoarded={boardedNowId === open.id}
              onAction={act}
              onClose={() => setOpenId(null)}
              closeLabel="Kapat"
            />
          </div>
        </div>
      )}
    </div>
  )
}
