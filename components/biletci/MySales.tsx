'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { adminFetchInit } from '@/lib/adminRequestInit'
import type { MoneyTotals } from '@/lib/staff/dailyReport'
import type { StaffBookingView } from '@/lib/staff/bookingMoney'
import {
  Alert,
  DateStepper,
  MealText,
  Stats,
  StatusDot,
  formatDateLong,
  formatTL,
  formatTime,
  istanbulToday,
  mealShort,
  ui,
} from '@/components/staff/staffUi'

function paymentText(s: StaffBookingView): string {
  const parts: string[] = []
  if (s.money.paidCash > 0) parts.push(`Nakit ${formatTL(s.money.paidCash)}`)
  if (s.money.paidCard > 0) parts.push(`Kart ${formatTL(s.money.paidCard)}`)
  return parts.join(' · ')
}

function Status({ s }: { s: StaffBookingView }) {
  if (s.checkedInAt) return <StatusDot tone="info">Bindi</StatusDot>
  if (s.money.balance > 0) return <StatusDot tone="warn">Kapora</StatusDot>
  return <StatusDot tone="good">Ödendi</StatusDot>
}

/** Biletçinin o gün kestiği biletler ve kasası (nakit / kart / kapora / kalan, menü sayıları). */
export default function MySales({
  authToken,
  agentEmail,
  refreshKey,
  onUnauthorized,
}: {
  authToken: string
  agentEmail: string
  refreshKey: number
  onUnauthorized: () => void
}) {
  const today = useMemo(() => istanbulToday(), [])
  const [date, setDate] = useState(today)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [totals, setTotals] = useState<MoneyTotals | null>(null)
  const [sales, setSales] = useState<StaffBookingView[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(
        `/api/biletci/sales?date=${date}`,
        adminFetchInit({}, { bearerToken: authToken, adminEmail: agentEmail || null })
      )
      if (res.status === 401) {
        onUnauthorized()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Satışlar yüklenemedi.')
        return
      }
      setTotals(data.totals ?? null)
      setSales(Array.isArray(data.sales) ? data.sales : [])
    } catch {
      setError('Bağlantı hatası.')
    } finally {
      setLoading(false)
    }
  }, [date, authToken, agentEmail, onUnauthorized])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateStepper date={date} today={today} onChange={setDate} maxDate={today} caption="Satış günü" />
        <button type="button" onClick={() => void load()} className={ui.btnGhost}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Yenile
        </button>
      </div>

      {error && <Alert>{error}</Alert>}

      {totals && (
        <Stats
          items={[
            { label: 'Satış', value: formatTL(totals.revenue), sub: `${totals.bookings} bilet, ${totals.pax} kişi` },
            { label: 'Nakit', value: formatTL(totals.cash) },
            { label: 'Kart', value: formatTL(totals.card) },
            {
              label: 'Binişte alınacak',
              value: formatTL(totals.balance),
              tone: totals.balance > 0 ? 'bad' : 'default',
              sub: totals.depositBookings > 0 ? `${totals.depositBookings} kaporalı bilet` : 'Kaporalı bilet yok',
            },
          ]}
        />
      )}

      {totals && totals.meals.length > 0 && (
        <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
          <p className="text-[13px] text-[#646b75]">Menü</p>
          {totals.meals.map((m) => (
            <p key={m.key} className="text-sm">
              <span className="text-[#646b75]">{mealShort(m.label)}</span>{' '}
              <span className="text-lg font-semibold tabular-nums">{m.count}</span>
            </p>
          ))}
        </div>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className={ui.sectionTitle}>Kesilen biletler</h2>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-[#8a919a]" />}
        </div>

        {!loading && sales.length === 0 ? (
          <p className="border-t border-[#e9ebee] py-10 text-center text-sm text-[#646b75]">
            {date === today ? 'Bugün henüz bilet kesilmedi.' : 'Bu gün için kesilmiş bilet yok.'}
          </p>
        ) : (
          <>
            {/* Mobil: satır listesi */}
            <ul className="divide-y divide-[#e9ebee] border-t border-[#e9ebee] md:hidden">
              {sales.map((s) => (
                <li key={s.id} className="py-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate font-medium">{s.customerName}</p>
                    <p className="shrink-0 font-semibold tabular-nums">{formatTL(s.money.total)}</p>
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-[#646b75]">
                    {formatTime(s.createdAt)} · {s.tourTitle}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#646b75]">
                    <Status s={s} />
                    <span>{s.pax} kişi</span>
                    {s.meals.length > 0 && <MealText meals={s.meals} />}
                    {s.money.balance > 0 && <span className="font-medium text-amber-700">Kalan {formatTL(s.money.balance)}</span>}
                  </div>
                </li>
              ))}
            </ul>

            {/* Masaüstü: tablo */}
            <div className="hidden md:block">
              <table className="w-full text-sm">
                <thead className="border-y border-[#e9ebee]">
                  <tr>
                    <th className={ui.th}>Saat</th>
                    <th className={ui.th}>Müşteri</th>
                    <th className={ui.th}>Tur</th>
                    <th className={`${ui.th} text-right`}>Kişi</th>
                    <th className={ui.th}>Menü</th>
                    <th className={`${ui.th} text-right`}>Tutar</th>
                    <th className={ui.th}>Ödeme</th>
                    <th className={ui.th}>Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e9ebee]">
                  {sales.map((s) => (
                    <tr key={s.id} className="align-top">
                      <td className={`${ui.td} tabular-nums text-[#646b75]`}>{formatTime(s.createdAt)}</td>
                      <td className={ui.td}>
                        <p className="font-medium">{s.customerName}</p>
                        <p className="font-mono text-xs text-[#8a919a]">{s.reference}</p>
                      </td>
                      <td className={`${ui.td} max-w-[260px]`}>
                        <p className="truncate">{s.tourTitle}</p>
                        {s.date !== date && <p className="text-xs text-[#646b75]">{formatDateLong(s.date)}</p>}
                      </td>
                      <td className={`${ui.td} ${ui.num}`}>{s.pax}</td>
                      <td className={`${ui.td} text-[#646b75]`}>{s.meals.length ? <MealText meals={s.meals} /> : '—'}</td>
                      <td className={`${ui.td} ${ui.num} font-medium`}>{formatTL(s.money.total)}</td>
                      <td className={`${ui.td} text-[#646b75]`}>
                        <p>{paymentText(s) || '—'}</p>
                        {s.money.balance > 0 && <p className="font-medium text-amber-700">Kalan {formatTL(s.money.balance)}</p>}
                      </td>
                      <td className={ui.td}>
                        <Status s={s} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
