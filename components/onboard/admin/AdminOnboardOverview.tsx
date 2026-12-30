'use client'

import { ArrowUpRight, Download } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Alert, PageHeader, Section, Segmented, Stats, StatusDot, istanbulToday, shiftDate, ui } from '@/components/staff/staffUi'
import { CONCIERGE_STAFF_LABELS } from '@/lib/onboard/config'
import { computeTourState } from '@/lib/onboard/tourState'
import { getOnboardText } from '@/lib/onboard/text'
import type { ConciergeServiceKey, EffectiveProgram } from '@/lib/onboard/types'
import { SetupAlert, useAdminData } from './adminShared'

type StatsPayload = {
  totals: Record<string, number>
  concierge: { total: number; done: number; cancelled: number; open: number; medianResponseMin: number | null; byService: Record<string, number> }
}
type DayPayload = { setupMissing: boolean; effective: EffectiveProgram; override: unknown }
type FeedbackPayload = { summary: { count: number; average: number | null } }

const t = getOnboardText('tr')
const METRIC_LABELS: Record<string, string> = {
  open: 'Genel QR ile açılış',
  'open:loc': 'Konum QR’ı ile açılış',
  'view:menu': 'Yiyecek & içecek',
  'view:program': 'Tur programı',
  'view:concierge': 'Ekibi çağır',
  'view:orders': 'Siparişlerim',
  'view:explore': 'Koyları keşfet',
  'view:guide': 'Tekne rehberi',
  'view:wifi': 'Wi-Fi',
  'view:help': 'Yardım & destek',
  'view:feedback': 'Değerlendirme',
  'view:home': 'Ana sayfa',
  wifi_copy: 'Wi-Fi şifresi kopyalama',
  'vessel:fullscreen': 'Tekne haritası: tam ekran',
  'vessel:open': 'VesselFinder’da görüntüleme',
  feedback: 'Gönderilen değerlendirme',
  'review:google': 'Google yorum bağlantısı',
  'review:tripadvisor': 'Tripadvisor yorum bağlantısı',
  'promo:yacht': 'Tanıtım: yat kiralama',
  'promo:sunset': 'Tanıtım: gün batımı',
  'promo:upgrade': 'Tanıtım: yükseltme',
  'promo:campaign': 'Tanıtım: kampanya',
}

export default function AdminOnboardOverview() {
  const today = istanbulToday()
  const [days, setDays] = useState<'1' | '7' | '30'>('7')
  const from = shiftDate(today, -(Number(days) - 1))
  const todayStats = useAdminData<StatsPayload>(`/api/admin/onboard/stats?from=${today}&to=${today}`)
  const stats = useAdminData<StatsPayload>(`/api/admin/onboard/stats?from=${from}&to=${today}`)
  const day = useAdminData<DayPayload>('/api/admin/onboard/day')
  const fb = useAdminData<FeedbackPayload>(`/api/admin/onboard/feedback?from=${today}&to=${today}`)

  const setupMissing = !!day.data?.setupMissing || stats.setupRequired
  const tour = day.data ? computeTourState(day.data.effective, Date.now()) : null
  const p = day.data?.effective
  const tt = todayStats.data?.totals ?? {}
  const metricRows = Object.entries(stats.data?.totals ?? {})
    .filter(([k]) => METRIC_LABELS[k])
    .sort((a, b) => b[1] - a[1])

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Poseidon Onboard"
        subtitle="Teknedeki misafirlerin dijital yolcu portalı: tur programı, menü ve sipariş, ekip çağırma, tekne rehberi, Wi-Fi ve değerlendirme."
        right={
          <a href="/onboard" target="_blank" rel="noopener noreferrer" className={ui.btnSecondary}>
            Portalı aç <ArrowUpRight className="h-4 w-4" />
          </a>
        }
      />
      <SetupAlert show={setupMissing} />
      {stats.error && !stats.setupRequired && <Alert>{stats.error}</Alert>}

      <Section first title="Bugün">
        {tour && p && (
          <p className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-[#3b4149]">
            <StatusDot tone={tour.phase === 'cancelled' ? 'bad' : tour.mode === 'before' || tour.mode === 'after' ? 'muted' : 'good'}>{t.stage[tour.phase]}</StatusDot>
            {tour.mode === 'atStop' && <span>Şu an: {p.stops[tour.index]?.title.tr}</span>}
            {tour.mode === 'cruising' && tour.nextIndex != null && (
              <span>
                Sıradaki: {p.stops[tour.nextIndex]?.title.tr} · {p.stops[tour.nextIndex]?.time}
              </span>
            )}
            {p.changed ? <StatusDot tone="warn">Bugüne özel değişiklik var{p.delayMin ? ` · ${p.delayMin} dk` : ''}</StatusDot> : <span className="text-[#646b75]">Standart program</span>}
            <Link href="/admin/onboard/program" className="font-medium text-primary hover:underline">
              Programı yönet
            </Link>
          </p>
        )}
        <Stats
          items={[
            { label: 'Portal açılışı', value: (tt.open ?? 0) + (tt['open:loc'] ?? 0), sub: `${tt['open:loc'] ?? 0} konum QR’ı ile` },
            { label: 'Ekip çağrısı', value: todayStats.data?.concierge.total ?? 0, sub: todayStats.data?.concierge.open ? `${todayStats.data.concierge.open} açık` : 'Açık talep yok', tone: todayStats.data?.concierge.open ? 'bad' : 'default' },
            {
              label: 'Ortanca yanıt süresi',
              value: todayStats.data?.concierge.medianResponseMin == null ? '—' : `${todayStats.data.concierge.medianResponseMin} dk`,
              sub: 'Talepten kabule',
            },
            {
              label: 'Değerlendirme',
              value: fb.data?.summary.count ?? 0,
              sub: fb.data?.summary.average != null ? `Ortalama ${fb.data.summary.average.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}` : '—',
            },
          ]}
        />
      </Section>

      <Section
        title="Kullanım"
        aside={
          <Segmented<'1' | '7' | '30'>
            fit
            size="sm"
            value={days}
            onChange={setDays}
            options={[
              { value: '1', label: 'Bugün' },
              { value: '7', label: '7 gün' },
              { value: '30', label: '30 gün' },
            ]}
          />
        }
      >
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-[14px] font-medium text-[#3b4149]">Portal</h3>
            {metricRows.length === 0 ? (
              <p className="text-[14px] text-[#646b75]">Bu aralıkta kayıt yok.</p>
            ) : (
              <table className="w-full text-[14px]" data-testid="onboard-usage">
                <tbody className="divide-y divide-[#eef0f2]">
                  {metricRows.map(([k, v]) => (
                    <tr key={k}>
                      <td className={ui.td}>{METRIC_LABELS[k]}</td>
                      <td className={`${ui.td} ${ui.num} font-medium`}>{v.toLocaleString('tr-TR')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div>
            <h3 className="mb-2 text-[14px] font-medium text-[#3b4149]">Ekip çağrıları</h3>
            <table className="w-full text-[14px]">
              <tbody className="divide-y divide-[#eef0f2]">
                {Object.entries(CONCIERGE_STAFF_LABELS).map(([k, label]) => (
                  <tr key={k}>
                    <td className={ui.td}>{label}</td>
                    <td className={`${ui.td} ${ui.num} font-medium`}>{stats.data?.concierge.byService[k as ConciergeServiceKey] ?? 0}</td>
                  </tr>
                ))}
                <tr>
                  <td className={`${ui.td} text-[#646b75]`}>Tamamlanan / iptal</td>
                  <td className={`${ui.td} ${ui.num} text-[#646b75]`}>
                    {stats.data?.concierge.done ?? 0} / {stats.data?.concierge.cancelled ?? 0}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <p className="mt-4 text-[13px] text-[#646b75]">Sayaçlar kişisel veri içermez. Sipariş ve ciro raporları QR menü › Satış raporları sayfasındadır.</p>
      </Section>

      <Section title="QR kodlar">
        <div className="flex flex-wrap items-start gap-8">
          <div className="flex items-start gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/api/admin/onboard/qr?format=svg&inline=1" alt="Genel Poseidon Onboard QR kodu" className="h-32 w-32 border border-[#e9ebee]" />
            <div className="max-w-xs text-[14px]">
              <p className="font-medium">Genel QR kod</p>
              <p className="mt-1 text-[#646b75]">Biniş noktası, broşür, bilet: tur programı, koylar, tekne rehberi ve Wi-Fi. Sipariş ve ekip çağırma açılmaz.</p>
              <div className="mt-2 flex gap-2">
                <a href="/api/admin/onboard/qr?format=png" className={ui.btnGhost}>
                  <Download className="h-4 w-4" /> PNG
                </a>
                <a href="/api/admin/onboard/qr?format=svg" className={ui.btnGhost}>
                  <Download className="h-4 w-4" /> SVG
                </a>
              </div>
            </div>
          </div>
          <div className="max-w-sm text-[14px]">
            <p className="font-medium">Konum QR kodları (masa, loca, yatak)</p>
            <p className="mt-1 text-[#646b75]">
              Mevcut basılı QR kodlar değişmez: okutulunca doğrudan o konumun portalı açılır. Sipariş ve concierge talepleri konuma bağlanır.
            </p>
            <Link href="/admin/qr-menu/konumlar" className={`${ui.btnGhost} mt-2`}>
              Konumlar ve QR kodlar <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </Section>
    </div>
  )
}
