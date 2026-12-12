'use client'

import { useState } from 'react'
import { Alert, PageHeader, Section, Segmented, Stats, istanbulToday, shiftDate, ui } from '@/components/staff/staffUi'
import type { FeedbackEntry } from '@/lib/onboard/types'
import { SetupAlert, fmtDateTime, useAdminData } from './adminShared'

type Payload = { from: string; to: string; entries: FeedbackEntry[]; summary: { count: number; average: number | null; distribution: number[] } }
type Preset = 'today' | 'week' | 'month' | 'season'

function range(p: Preset): { from: string; to: string } {
  const to = istanbulToday()
  if (p === 'today') return { from: to, to }
  if (p === 'week') return { from: shiftDate(to, -6), to }
  if (p === 'month') return { from: shiftDate(to, -29), to }
  return { from: `${to.slice(0, 4)}-01-01`, to }
}

export default function AdminOnboardFeedback() {
  const [preset, setPreset] = useState<Preset>('month')
  const [minRating, setMinRating] = useState<'all' | 'low' | 'high'>('all')
  const r = range(preset)
  const q = useAdminData<Payload>(`/api/admin/onboard/feedback?from=${r.from}&to=${r.to}`)
  const entries = (q.data?.entries ?? []).filter((e) => (minRating === 'low' ? e.rating <= 3 : minRating === 'high' ? e.rating >= 4 : true))
  const s = q.data?.summary

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Misafir değerlendirmeleri"
        subtitle="Portaldaki “Deneyiminizi değerlendirin” bölümünden gelen puan ve yorumlar. Google ve Tripadvisor bağlantıları her misafire puandan bağımsız olarak aynı gösterilir."
        right={
          <Segmented<Preset>
            fit
            value={preset}
            onChange={setPreset}
            options={[
              { value: 'today', label: 'Bugün' },
              { value: 'week', label: '7 gün' },
              { value: 'month', label: '30 gün' },
              { value: 'season', label: 'Bu yıl' },
            ]}
          />
        }
      />
      <SetupAlert show={q.setupRequired} />
      {q.error && !q.setupRequired && <Alert>{q.error}</Alert>}
      {s && (
        <Stats
          items={[
            { label: 'Değerlendirme', value: s.count },
            { label: 'Ortalama puan', value: s.average == null ? '—' : s.average.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) },
            { label: '4–5 puan', value: s.distribution[3] + s.distribution[4], tone: 'good' },
            { label: '1–3 puan', value: s.distribution[0] + s.distribution[1] + s.distribution[2], tone: s.distribution[0] + s.distribution[1] ? 'bad' : 'default' },
          ]}
        />
      )}
      {s && s.count > 0 && (
        <Section first title="Puan dağılımı">
          <table className="w-full max-w-md text-[14px]">
            <tbody className="divide-y divide-[#eef0f2]">
              {[5, 4, 3, 2, 1].map((n) => {
                const c = s.distribution[n - 1]
                const pct = s.count ? Math.round((c / s.count) * 100) : 0
                return (
                  <tr key={n}>
                    <td className={`${ui.td} w-16`}>{n} puan</td>
                    <td className={ui.td}>
                      <div className="h-2 rounded-[4px] bg-[#eef0f3]">
                        <div className="h-2 rounded-[4px] bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className={`${ui.td} ${ui.num} w-24 text-[#646b75]`}>
                      {c} · %{pct}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Section>
      )}
      <Section
        title="Yorumlar"
        aside={
          <Segmented<'all' | 'low' | 'high'>
            fit
            size="sm"
            value={minRating}
            onChange={setMinRating}
            options={[
              { value: 'all', label: 'Tümü' },
              { value: 'low', label: '1–3' },
              { value: 'high', label: '4–5' },
            ]}
          />
        }
      >
        {entries.length === 0 ? (
          <p className="border-y border-[#e9ebee] py-8 text-center text-[14px] text-[#646b75]">{q.data ? 'Bu aralıkta değerlendirme yok.' : 'Yükleniyor…'}</p>
        ) : (
          <table className="w-full text-[14px]" data-testid="feedback-table">
            <thead className="border-b border-[#e9ebee]">
              <tr>
                <th className={`${ui.th} w-36`}>Tarih</th>
                <th className={`${ui.th} w-16`}>Puan</th>
                <th className={ui.th}>Yorum</th>
                <th className={`${ui.th} w-48`}>Konum</th>
                <th className={`${ui.th} w-12`}>Dil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f2]">
              {entries.map((e) => (
                <tr key={e.id} className="align-top">
                  <td className={`${ui.td} text-[#646b75]`}>{fmtDateTime(e.createdAt)}</td>
                  <td className={`${ui.td} font-semibold tabular-nums ${e.rating <= 2 ? 'text-rose-600' : e.rating >= 4 ? 'text-emerald-700' : ''}`}>{e.rating}</td>
                  <td className={`${ui.td} whitespace-pre-line`}>{e.comment ?? <span className="text-[#8a919a]">—</span>}</td>
                  <td className={`${ui.td} text-[#646b75]`}>{e.location.section ? `${e.location.section} – ${e.location.label ?? ''}` : 'Genel QR'}</td>
                  <td className={`${ui.td} text-[#646b75]`}>{e.locale === 'en' ? 'EN' : 'TR'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </div>
  )
}
