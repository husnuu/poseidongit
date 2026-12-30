'use client'

import { ArrowUpRight, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Alert, DateStepper, PageHeader, Section, Stats, StatusDot, formatTime, istanbulToday, ui } from '@/components/staff/staffUi'
import { CONCIERGE_SERVICES, CONCIERGE_STAFF_LABELS, CONCIERGE_STATUS_LABELS } from '@/lib/onboard/config'
import type { ConciergeRequest, ConciergeServiceKey, ConciergeSettings } from '@/lib/onboard/types'
import { SetupAlert, adminFetch, useAdminData, inputFixed } from './adminShared'

type ListPayload = { date: string; requests: ConciergeRequest[]; serverTime: string }
type SettingsPayload = { setupMissing: boolean; concierge: ConciergeSettings; sections: string[] }

const TONE: Record<ConciergeRequest['status'], 'bad' | 'warn' | 'info' | 'good' | 'muted'> = {
  new: 'bad',
  accepted: 'warn',
  in_progress: 'info',
  done: 'good',
  cancelled: 'muted',
}

export default function AdminOnboardConcierge() {
  const [date, setDate] = useState(istanbulToday())
  const list = useAdminData<ListPayload>(`/api/admin/onboard/concierge?date=${date}`)
  const settings = useAdminData<SettingsPayload>('/api/admin/onboard/settings')
  const [busy, setBusy] = useState<string | null>(null)

  // Bugün açıkken canlı: 5 sn'de bir.
  useEffect(() => {
    if (date !== istanbulToday()) return
    const id = window.setInterval(() => document.visibilityState === 'visible' && void list.reload(), 5000)
    return () => window.clearInterval(id)
  }, [date, list.reload]) // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (r: ConciergeRequest, action: 'accept' | 'start' | 'done' | 'cancel') => {
    setBusy(`${r.id}:${action}`)
    const res = await adminFetch(`/api/admin/onboard/concierge/${r.id}`, { method: 'POST', body: { action } })
    setBusy(null)
    if (!res.ok) list.setError(res.error)
    void list.reload()
  }

  const reqs = list.data?.requests ?? []
  const open = reqs.filter((r) => ['new', 'accepted', 'in_progress'].includes(r.status))
  const done = reqs.filter((r) => r.status === 'done')
  const response = reqs
    .filter((r) => r.acceptedAt)
    .map((r) => (Date.parse(r.acceptedAt!) - Date.parse(r.createdAt)) / 60_000)
    .sort((a, b) => a - b)
  const median = response.length ? Math.round(response[Math.floor(response.length / 2)]) : null
  const setupMissing = list.setupRequired || !!settings.data?.setupMissing

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Ekip çağrıları"
        subtitle="Misafirlerin konum QR koduyla gönderdiği talepler. Servis ekibi /siparis ekranındaki Çağrılar sekmesinden sesli bildirimle görür."
        right={
          <a href="/siparis" target="_blank" rel="noopener noreferrer" className={ui.btnGhost}>
            Servis ekranı <ArrowUpRight className="h-4 w-4" />
          </a>
        }
      />
      <SetupAlert show={setupMissing} />
      {list.error && !list.setupRequired && <Alert>{list.error}</Alert>}

      <Section first title="Talepler" aside={<DateStepper date={date} today={istanbulToday()} onChange={setDate} />}>
        <Stats
          className="mb-5"
          items={[
            { label: 'Toplam talep', value: reqs.length },
            { label: 'Açık', value: open.length, tone: open.length ? 'bad' : 'default' },
            { label: 'Tamamlanan', value: done.length },
            { label: 'Ortanca yanıt süresi', value: median == null ? '—' : `${median} dk`, sub: 'Talepten kabule' },
          ]}
        />
        {reqs.length === 0 ? (
          <p className="border-y border-[#e9ebee] py-8 text-center text-[14px] text-[#646b75]">{list.data ? 'Bu gün talep yok.' : 'Yükleniyor…'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-[14px]" data-testid="admin-concierge-table">
              <thead className="border-b border-[#e9ebee]">
                <tr>
                  <th className={`${ui.th} w-16`}>Saat</th>
                  <th className={ui.th}>Hizmet</th>
                  <th className={ui.th}>Konum</th>
                  <th className={ui.th}>Not</th>
                  <th className={ui.th}>Durum</th>
                  <th className={`${ui.th} w-56`} />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef0f2]">
                {reqs.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className={`${ui.td} tabular-nums`}>{formatTime(r.createdAt)}</td>
                    <td className={`${ui.td} font-medium`}>{CONCIERGE_STAFF_LABELS[r.service]}</td>
                    <td className={ui.td}>
                      {r.location.name}
                      {r.location.deck && <span className="text-[#8a919a]"> · {r.location.deck}</span>}
                    </td>
                    <td className={`${ui.td} text-[#3b4149]`}>{r.note ?? '—'}</td>
                    <td className={ui.td}>
                      <StatusDot tone={TONE[r.status]}>{CONCIERGE_STATUS_LABELS[r.status]}</StatusDot>
                      <p className="mt-0.5 text-[12.5px] text-[#8a919a]">
                        {r.status === 'done' && `${formatTime(r.doneAt)} · ${r.doneBy ?? ''}`}
                        {r.status === 'cancelled' && `${formatTime(r.cancelledAt)} · ${r.cancelledBy ?? ''}`}
                        {(r.status === 'accepted' || r.status === 'in_progress') && (r.acceptedBy ?? '')}
                      </p>
                    </td>
                    <td className={`${ui.td} whitespace-nowrap text-right`}>
                      {r.status === 'new' && (
                        <button type="button" className={ui.btnGhost} disabled={!!busy} onClick={() => act(r, 'accept')}>
                          Kabul et
                        </button>
                      )}
                      {['new', 'accepted', 'in_progress'].includes(r.status) && (
                        <>
                          <button type="button" className={ui.btnGhost} disabled={!!busy} onClick={() => act(r, 'done')}>
                            {busy === `${r.id}:done` && <Loader2 className="h-4 w-4 animate-spin" />} Tamamlandı
                          </button>
                          <button type="button" className={ui.btnGhost} disabled={!!busy} onClick={() => act(r, 'cancel')}>
                            İptal
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {settings.data && <Permissions key={JSON.stringify(settings.data.concierge)} data={settings.data} disabled={setupMissing} onSaved={() => void settings.reload()} />}
    </div>
  )
}

function Permissions({ data, disabled, onSaved }: { data: SettingsPayload; disabled: boolean; onSaved: () => void }) {
  const [disabledMap, setDisabledMap] = useState(data.concierge.disabled)
  const [cooldown, setCooldown] = useState(String(data.concierge.cooldownSec))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'info' | 'bad'; text: string } | null>(null)
  const sections = data.sections

  const isOn = (k: ConciergeServiceKey, s: string) => !(disabledMap[k] ?? []).includes(s)
  const flip = (k: ConciergeServiceKey, s: string) =>
    setDisabledMap((m) => {
      const cur = m[k] ?? []
      return { ...m, [k]: cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s] }
    })

  const save = async () => {
    setBusy(true)
    const r = await adminFetch('/api/admin/onboard/settings', { method: 'PATCH', body: { section: 'concierge', value: { disabled: disabledMap, cooldownSec: Number(cooldown) } } })
    setBusy(false)
    setMsg(r.ok ? { tone: 'info', text: 'Hizmet izinleri kaydedildi.' } : { tone: 'bad', text: r.error })
    if (r.ok) onSaved()
  }

  return (
    <Section title="Bölümlere göre hizmetler" aside="Eco, Premium, First Class …">
      <p className="mb-4 max-w-3xl text-[14px] text-[#646b75]">
        Bölümler, QR menü › Konumlar sayfasındaki konumlardan gelir. İşareti kaldırılan hizmet o bölümdeki misafirlere gösterilmez ve gönderilemez. Acil durumlar
        için misafirler her zaman doğrudan mürettebata yönlendirilir.
      </p>
      {sections.length === 0 ? (
        <p className="text-[14px] text-[#646b75]">Henüz konum yok. Önce QR menü › Konumlar ve QR kodlar sayfasından konum ekleyin.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="text-[14px]" data-testid="concierge-matrix">
            <thead className="border-b border-[#e9ebee]">
              <tr>
                <th className={`${ui.th} pr-8`}>Hizmet</th>
                {sections.map((s) => (
                  <th key={s} className={`${ui.th} text-center`}>
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f2]">
              {CONCIERGE_SERVICES.map((k) => (
                <tr key={k}>
                  <td className={`${ui.td} pr-8 font-medium`}>{CONCIERGE_STAFF_LABELS[k]}</td>
                  {sections.map((s) => (
                    <td key={s} className={`${ui.td} text-center`}>
                      <input type="checkbox" className="h-4 w-4 accent-[#2168b8]" checked={isOn(k, s)} disabled={disabled} onChange={() => flip(k, s)} aria-label={`${CONCIERGE_STAFF_LABELS[k]} · ${s}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <label className="mt-5 flex flex-wrap items-center gap-2 text-[14px]">
        Tamamlanan bir talepten sonra aynı konumdan aynı hizmet için bekleme
        <input type="number" min={0} max={1800} step={15} className={`${inputFixed} h-10 w-24`} value={cooldown} onChange={(e) => setCooldown(e.target.value)} disabled={disabled} />
        saniye
      </label>
      <p className="mt-1 text-[13px] text-[#646b75]">Açık bir talep varken aynı konumdan aynı hizmet zaten ikinci kez gönderilemez.</p>
      <div className="mt-4 flex items-center gap-3">
        <button type="button" className={ui.btnPrimary} onClick={save} disabled={busy || disabled}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Kaydet
        </button>
        {msg && <span className={`text-[14px] ${msg.tone === 'bad' ? 'text-rose-600' : 'text-[#1d4f8a]'}`}>{msg.text}</span>}
      </div>
    </Section>
  )
}
