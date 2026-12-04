'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Printer, RefreshCw } from 'lucide-react'
import type { DailyReport, MoneyTotals } from '@/lib/staff/dailyReport'
import type { MealCount } from '@/lib/staff/bookingMoney'
import { Alert, DateStepper, Segmented, Stats, formatDateLong, formatTL, istanbulToday, mealShort, ui } from '@/components/staff/staffUi'

type Basis = 'tour' | 'sale'

function mealCount(meals: MealCount[], key: string): number {
  return meals.find((m) => m.key === key)?.count ?? 0
}

/** Mobilde tablo yerine: anahtar / değer ızgarası. */
function KV({ items }: { items: { k: string; v: React.ReactNode; cls?: string }[] }) {
  return (
    <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-[13px]">
      {items.map((it) => (
        <div key={it.k} className="flex justify-between gap-2">
          <dt className="text-[#646b75]">{it.k}</dt>
          <dd className={`font-medium tabular-nums ${it.cls ?? ''}`}>{it.v}</dd>
        </div>
      ))}
    </dl>
  )
}

function SectionHead({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className={ui.sectionTitle}>{title}</h2>
      {note && <p className="text-[13px] text-[#8a919a]">{note}</p>}
    </div>
  )
}

const balanceCls = (n: number) => (n > 0 ? 'text-rose-600' : '')

/**
 * Gün sonu: toplam ciro, kanal (biletçi / web / ofis) ayrımı, biletçi bazında nakit-kart-kapora
 * ve menü (balık / tavuk …) sayıları, sefer bazında doluluk. Check-in panelinde ve admin "Gün Sonu"nda.
 */
export default function DailyReportView({
  endpoint = '/api/checkin/day',
  onUnauthorized,
  initialDate,
}: {
  endpoint?: string
  onUnauthorized?: () => void
  initialDate?: string
}) {
  const today = istanbulToday()
  const [date, setDate] = useState(initialDate ?? today)
  const [basis, setBasis] = useState<Basis>('tour')
  const [report, setReport] = useState<DailyReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${endpoint}?date=${date}&basis=${basis}`, { credentials: 'include' })
      if (res.status === 401) {
        onUnauthorized?.()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Rapor yüklenemedi.')
        return
      }
      setReport(data.report ?? null)
    } catch {
      setError('Bağlantı hatası.')
    } finally {
      setLoading(false)
    }
  }, [endpoint, date, basis, onUnauthorized])

  useEffect(() => {
    void load()
  }, [load])

  const r = report
  const ticketers = r?.sellers.filter((s) => s.channel === 'ticketer') ?? []
  const mealCols = r?.totals.meals ?? []
  const channels: { label: string; t: MoneyTotals }[] = r
    ? [
        { label: 'Biletçi', t: r.channels.ticketer },
        { label: 'Web sitesi', t: r.channels.web },
        ...(r.channels.office.bookings > 0 ? [{ label: 'Ofis / admin', t: r.channels.office }] : []),
      ]
    : []
  const showOther = channels.some((c) => c.t.other > 0)

  const channelCells = (t: MoneyTotals) => [
    t.bookings,
    t.pax,
    formatTL(t.revenue),
    formatTL(t.cash + t.collectedCash),
    formatTL(t.card + t.collectedCard),
    formatTL(t.online),
    ...(showOther ? [formatTL(t.other)] : []),
    t.deposit > 0 ? `${formatTL(t.deposit)} (${t.depositBookings})` : formatTL(0),
  ]

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <DateStepper date={date} today={today} onChange={setDate} caption={basis === 'tour' ? 'Sefer günü' : 'Satış günü'} />
        <div className="flex flex-wrap items-center gap-2">
          <Segmented<Basis>
            size="sm"
            value={basis}
            onChange={setBasis}
            options={[
              { value: 'tour', label: 'Sefer tarihine göre' },
              { value: 'sale', label: 'Satış tarihine göre' },
            ]}
          />
          <button type="button" onClick={() => void load()} className={ui.iconBtn} aria-label="Yenile">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button type="button" onClick={() => window.print()} className={ui.btnGhost}>
            <Printer className="h-4 w-4" /> Yazdır
          </button>
        </div>
      </div>

      <div className="hidden print:block">
        <p className="text-lg font-semibold">Gün sonu raporu, {formatDateLong(date)}</p>
        <p className="text-sm">{basis === 'tour' ? 'Sefer tarihine göre' : 'Satış tarihine göre'}</p>
      </div>

      {error && <Alert>{error}</Alert>}
      {loading && !r && (
        <div className="flex min-h-[30vh] items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[#8a919a]" />
        </div>
      )}

      {r && (
        <>
          <Stats
            className="-mt-2"
            items={[
              { label: 'Toplam ciro', value: formatTL(r.totals.revenue), sub: `${r.totals.bookings} bilet` },
              {
                label: 'Tahsil edilen',
                value: formatTL(r.totals.collected),
                sub: `Nakit ${formatTL(r.totals.cash + r.totals.collectedCash)}, kart ${formatTL(r.totals.card + r.totals.collectedCard + r.totals.online)}`,
              },
              {
                label: 'Açık bakiye',
                value: formatTL(r.totals.balance),
                tone: r.totals.balance > 0 ? 'bad' : 'default',
                sub: r.pendingCount > 0 ? `Ayrıca ${r.pendingCount} ödeme bekleyen kayıt` : undefined,
              },
              { label: 'Yolcu', value: `${r.totals.boardedPax} / ${r.totals.pax}`, sub: 'bindi / toplam' },
            ]}
          />

          {mealCols.length > 0 && (
            <section>
              <SectionHead title="Menü" note="Yetişkin ve çocuk; bebekler hariç" />
              <div className="flex flex-wrap gap-x-12 gap-y-3 pt-1">
                {mealCols.map((m) => (
                  <div key={m.key}>
                    <p className="text-[13px] text-[#646b75]">{mealShort(m.label)}</p>
                    <p className="text-2xl font-semibold tabular-nums">{m.count}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <SectionHead title="Satış kanalları" note="Nakit ve kart, binişte tahsil edilenleri de içerir." />
            <ul className="divide-y divide-[#e9ebee] border-y border-[#e9ebee] md:hidden">
              {channels.map(({ label, t }) => (
                <li key={label} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium">{label}</p>
                    <p className="font-semibold tabular-nums">{formatTL(t.revenue)}</p>
                  </div>
                  <p className="text-[13px] text-[#646b75]">
                    {t.bookings} bilet, {t.pax} kişi
                  </p>
                  <KV
                    items={[
                      { k: 'Nakit', v: formatTL(t.cash + t.collectedCash) },
                      { k: 'Kart', v: formatTL(t.card + t.collectedCard) },
                      ...(t.online > 0 ? [{ k: 'Online', v: formatTL(t.online) }] : []),
                      { k: 'Kapora', v: formatTL(t.deposit) },
                      { k: 'Kalan', v: formatTL(t.balance), cls: balanceCls(t.balance) },
                    ]}
                  />
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="border-y border-[#e9ebee]">
                  <tr>
                    <th className={ui.th}>Kanal</th>
                    {['Bilet', 'Kişi', 'Ciro', 'Nakit', 'Kart', 'Online', ...(showOther ? ['Diğer'] : []), 'Kapora', 'Kalan'].map((h) => (
                      <th key={h} className={`${ui.th} text-right`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e9ebee]">
                  {channels.map(({ label, t }) => (
                    <tr key={label}>
                      <td className={`${ui.td} font-medium`}>{label}</td>
                      {channelCells(t).map((v, i) => (
                        <td key={i} className={`${ui.td} ${ui.num} ${i === 2 ? 'font-medium' : 'text-[#3b4149]'}`}>
                          {v}
                        </td>
                      ))}
                      <td className={`${ui.td} ${ui.num} font-medium ${balanceCls(t.balance)}`}>{formatTL(t.balance)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-[#d4d8dd] font-semibold">
                  <tr>
                    <td className={ui.td}>Toplam</td>
                    {channelCells(r.totals).map((v, i) => (
                      <td key={i} className={`${ui.td} ${ui.num}`}>
                        {v}
                      </td>
                    ))}
                    <td className={`${ui.td} ${ui.num} ${balanceCls(r.totals.balance)}`}>{formatTL(r.totals.balance)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <section>
            <SectionHead title="Biletçiler" />
            {ticketers.length === 0 ? (
              <p className="border-y border-[#e9ebee] py-8 text-center text-sm text-[#646b75]">Bu gün biletçi satışı yok.</p>
            ) : (
              <>
                <ul className="divide-y divide-[#e9ebee] border-y border-[#e9ebee] md:hidden">
                  {ticketers.map((s) => (
                    <li key={s.key} className="py-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-medium">{s.name}</p>
                        <p className="font-semibold tabular-nums">{formatTL(s.revenue)}</p>
                      </div>
                      <p className="text-[13px] text-[#646b75]">
                        {s.bookings} bilet, {s.pax} kişi
                      </p>
                      <KV
                        items={[
                          { k: 'Nakit', v: formatTL(s.cash + s.collectedCash) },
                          { k: 'Kart', v: formatTL(s.card + s.collectedCard) },
                          { k: 'Kapora', v: formatTL(s.deposit) },
                          { k: 'Kalan', v: formatTL(s.balance), cls: balanceCls(s.balance) },
                          ...mealCols.map((m) => ({ k: mealShort(m.label), v: mealCount(s.meals, m.key) })),
                        ]}
                      />
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="border-y border-[#e9ebee]">
                      <tr>
                        <th className={ui.th}>Biletçi</th>
                        {['Bilet', 'Kişi', 'Ciro', 'Nakit', 'Kart', 'Kapora', 'Kalan'].map((h) => (
                          <th key={h} className={`${ui.th} text-right`}>
                            {h}
                          </th>
                        ))}
                        {mealCols.map((m, i) => (
                          <th key={m.key} className={`${ui.th} text-right ${i === 0 ? 'border-l border-[#e9ebee]' : ''}`}>
                            {mealShort(m.label)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e9ebee]">
                      {ticketers.map((s) => (
                        <tr key={s.key}>
                          <td className={`${ui.td} font-medium`}>{s.name}</td>
                          <td className={`${ui.td} ${ui.num} text-[#3b4149]`}>{s.bookings}</td>
                          <td className={`${ui.td} ${ui.num} text-[#3b4149]`}>{s.pax}</td>
                          <td className={`${ui.td} ${ui.num} font-medium`}>{formatTL(s.revenue)}</td>
                          <td className={`${ui.td} ${ui.num} text-[#3b4149]`}>{formatTL(s.cash + s.collectedCash)}</td>
                          <td className={`${ui.td} ${ui.num} text-[#3b4149]`}>{formatTL(s.card + s.collectedCard)}</td>
                          <td className={`${ui.td} ${ui.num} text-[#3b4149]`}>{formatTL(s.deposit)}</td>
                          <td className={`${ui.td} ${ui.num} font-medium ${balanceCls(s.balance)}`}>{formatTL(s.balance)}</td>
                          {mealCols.map((m, i) => (
                            <td key={m.key} className={`${ui.td} ${ui.num} ${i === 0 ? 'border-l border-[#e9ebee]' : ''}`}>
                              {mealCount(s.meals, m.key) || <span className="text-[#c5cad0]">0</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {r.trips.length > 0 && (
            <section>
              <SectionHead title="Seferler" />
              <ul className="divide-y divide-[#e9ebee] border-y border-[#e9ebee] md:hidden">
                {r.trips.map((t) => (
                  <li key={t.key} className="py-3">
                    <p className="truncate text-sm">
                      <span className="font-medium tabular-nums">{t.time ?? '—'}</span> <span className="text-[#3b4149]">{t.tourTitle}</span>
                    </p>
                    <KV
                      items={[
                        { k: 'Bindi', v: `${t.boardedPax} / ${t.pax}` },
                        ...mealCols.map((m) => ({ k: mealShort(m.label), v: mealCount(t.meals, m.key) })),
                      ]}
                    />
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="border-y border-[#e9ebee]">
                    <tr>
                      <th className={`${ui.th} w-16`}>Saat</th>
                      <th className={ui.th}>Tur</th>
                      <th className={`${ui.th} text-right`}>Kişi</th>
                      <th className={`${ui.th} text-right`}>Bindi</th>
                      {mealCols.map((m, i) => (
                        <th key={m.key} className={`${ui.th} text-right ${i === 0 ? 'border-l border-[#e9ebee]' : ''}`}>
                          {mealShort(m.label)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e9ebee]">
                    {r.trips.map((t) => (
                      <tr key={t.key}>
                        <td className={`${ui.td} font-medium tabular-nums`}>{t.time ?? '—'}</td>
                        <td className={`${ui.td} text-[#3b4149]`}>{t.tourTitle}</td>
                        <td className={`${ui.td} ${ui.num}`}>{t.pax}</td>
                        <td className={`${ui.td} ${ui.num} ${t.boardedPax < t.pax ? 'text-[#646b75]' : 'text-emerald-700'}`}>{t.boardedPax}</td>
                        {mealCols.map((m, i) => (
                          <td key={m.key} className={`${ui.td} ${ui.num} ${i === 0 ? 'border-l border-[#e9ebee]' : ''}`}>
                            {mealCount(t.meals, m.key) || <span className="text-[#c5cad0]">0</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
