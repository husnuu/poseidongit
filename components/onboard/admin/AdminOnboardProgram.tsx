'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Alert, DateStepper, PageHeader, Section, Segmented, StatusDot, ui } from '@/components/staff/staffUi'
import { computeTourState, effectiveProgram, fromMin, stopTimings } from '@/lib/onboard/tourState'
import { getOnboardText } from '@/lib/onboard/text'
import type { Announcement, CoveGuide, DayOverride, DayProgram, EffectiveProgram, L10n, ProgramStop } from '@/lib/onboard/types'
import { L10nInput, SetupAlert, Toggle, adminFetch, fmtDateTime, useAdminData, inputFixed } from './adminShared'
import { StopEditor, normalizeStops } from './StopEditor'

type DayPayload = {
  day: string
  today: string
  setupMissing: boolean
  override: DayOverride | null
  standard: DayProgram
  effective: EffectiveProgram
  upcoming: DayOverride[]
}
type SettingsPayload = {
  setupMissing: boolean
  content: { coves: CoveGuide[]; standard: DayProgram }
  saved: { standard_program?: unknown }
  sanityStandard: DayProgram
}

const EMPTY: L10n = { tr: '', en: '' }
const DELAYS = [-15, 0, 15, 30, 45, 60]
const t = getOnboardText('tr')

export default function AdminOnboardProgram() {
  const [date, setDate] = useState<string | null>(null)
  const day = useAdminData<DayPayload>(`/api/admin/onboard/day${date ? `?date=${date}` : ''}`)
  const settings = useAdminData<SettingsPayload>('/api/admin/onboard/settings')
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!date && day.data) setDate(day.data.day)
  }, [date, day.data])

  const setupMissing = !!day.data?.setupMissing || day.setupRequired
  const coves = settings.data?.content.coves ?? []

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Tur programı ve duyurular"
        subtitle="Portaldaki program İstanbul saatine göre kendiliğinden ilerler. Günlük değişiklikler yalnızca seçilen günü etkiler ve standart programın önüne geçer."
      />
      <SetupAlert show={setupMissing} />
      {(day.error && !day.setupRequired) && <Alert>{day.error}</Alert>}
      {notice && <Alert tone="info">{notice}</Alert>}

      {day.data && (
        <DayEditor
          key={`${day.data.day}:${day.data.override?.updatedAt ?? 'none'}`}
          data={day.data}
          coves={coves}
          disabled={setupMissing}
          onDate={(d) => setDate(d)}
          onSaved={(d, text) => {
            day.setData(d)
            setNotice(text)
          }}
          onError={(e) => day.setError(e)}
        />
      )}

      <Announcements disabled={setupMissing} />

      {day.data && day.data.upcoming.length > 0 && (
        <Section title="Günlük değişiklikler" aside="Bugün ve sonrası">
          <table className="w-full max-w-3xl text-[14px]">
            <thead className="border-b border-[#e9ebee]">
              <tr>
                <th className={ui.th}>Gün</th>
                <th className={ui.th}>Değişiklik</th>
                <th className={ui.th}>Son değişiklik</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f2]">
              {day.data.upcoming.map((o) => (
                <tr key={o.day}>
                  <td className={ui.td}>
                    <button type="button" className="font-medium text-primary hover:underline" onClick={() => setDate(o.day)}>
                      {new Date(`${o.day}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'short' })}
                    </button>
                  </td>
                  <td className={`${ui.td} text-[#3b4149]`}>{describeOverride(o)}</td>
                  <td className={`${ui.td} text-[#646b75]`}>
                    {o.updatedBy ?? '—'} · {fmtDateTime(o.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {settings.data && (
        <StandardProgram
          data={settings.data}
          disabled={setupMissing}
          onSaved={(text) => {
            setNotice(text)
            void settings.reload()
            void day.reload()
          }}
          onError={(e) => settings.setError(e)}
        />
      )}
      {settings.error && !settings.setupRequired && <Alert>{settings.error}</Alert>}
    </div>
  )
}

function describeOverride(o: DayOverride): string {
  const parts: string[] = []
  if (o.cancelled) parts.push('Tur yapılmıyor')
  if (o.delayMin) parts.push(o.delayMin > 0 ? `${o.delayMin} dk gecikme` : `${-o.delayMin} dk erken`)
  if (o.stops) parts.push(`Güne özel rota (${o.stops.length} satır)`)
  if (o.lunch === null) parts.push('Öğle yemeği yok')
  else if (o.lunch) parts.push(`Öğle ${o.lunch.start}–${o.lunch.end}`)
  if (o.routeNote?.tr) parts.push(`Not: ${o.routeNote.tr}`)
  return parts.join(' · ') || 'Değişiklik yok'
}

// ─── Günlük program ───────────────────────────────────────────────────────────

function DayEditor({
  data,
  coves,
  disabled,
  onDate,
  onSaved,
  onError,
}: {
  data: DayPayload
  coves: CoveGuide[]
  disabled: boolean
  onDate: (d: string) => void
  onSaved: (d: DayPayload, text: string) => void
  onError: (e: string) => void
}) {
  const o = data.override
  const [delay, setDelay] = useState(o?.delayMin ?? 0)
  const [note, setNote] = useState<L10n>(o?.routeNote ?? EMPTY)
  const [cancelled, setCancelled] = useState(o?.cancelled ?? false)
  const [customStops, setCustomStops] = useState(!!o?.stops)
  const [stops, setStops] = useState<ProgramStop[]>(o?.stops ?? data.standard.stops)
  const [lunchMode, setLunchMode] = useState<'standard' | 'custom' | 'none'>(o?.lunch === null ? 'none' : o?.lunch ? 'custom' : 'standard')
  const [lunch, setLunch] = useState(o?.lunch ?? data.standard.lunch ?? { start: '12:30', end: '13:15' })
  const [saving, setSaving] = useState<null | 'save' | 'reset'>(null)
  const past = data.day < data.today

  const draft: DayOverride = {
    day: data.day,
    delayMin: delay,
    stops: customStops ? normalizeStops(stops) : null,
    lunch: lunchMode === 'standard' ? undefined : lunchMode === 'none' ? null : lunch,
    routeNote: note.tr || note.en ? note : null,
    cancelled,
    updatedAt: null,
    updatedBy: null,
  }
  const preview = useMemo(() => effectiveProgram(data.standard, draft, data.day), [data.standard, draft, data.day]) // eslint-disable-line react-hooks/exhaustive-deps
  const now = data.day === data.today ? computeTourState(preview, Date.now()) : null

  const save = async () => {
    setSaving('save')
    const r = await adminFetch<DayPayload>('/api/admin/onboard/day', {
      method: 'PUT',
      body: {
        date: data.day,
        delayMin: delay,
        stops: customStops ? normalizeStops(stops) : null,
        lunch: lunchMode === 'standard' ? 'standard' : lunchMode === 'none' ? null : lunch,
        routeNote: note.tr || note.en ? note : null,
        cancelled,
      },
    })
    setSaving(null)
    if (r.ok) onSaved(r.data, 'Günlük program kaydedildi. Açık portallar en geç 30 saniye içinde güncellenir.')
    else onError(r.error)
  }
  const reset = async () => {
    setSaving('reset')
    const r = await adminFetch<DayPayload>(`/api/admin/onboard/day?date=${data.day}`, { method: 'DELETE' })
    setSaving(null)
    if (r.ok) onSaved(r.data, 'Bu gün standart programa döndürüldü.')
    else onError(r.error)
  }

  return (
    <Section first title="Günlük program" aside={<DateStepper date={data.day} today={data.today} onChange={onDate} />}>
      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-1">
        {o ? (
          <StatusDot tone="warn">Bu güne özel değişiklik var · {o.updatedBy ?? '—'}, {fmtDateTime(o.updatedAt)}</StatusDot>
        ) : (
          <StatusDot tone="muted">Standart program uygulanıyor</StatusDot>
        )}
        {now && (
          <span className="text-[13.5px] text-[#3b4149]">
            Şu an: <span className="font-medium">{t.stage[now.phase]}</span>
            {now.mode === 'atStop' && ` · ${preview.stops[now.index]?.title.tr}`}
            {now.mode === 'cruising' && now.nextIndex != null && ` · ${preview.stops[now.nextIndex]?.title.tr} yolunda`}
          </span>
        )}
      </div>

      <fieldset disabled={disabled || past} className="space-y-6 disabled:opacity-60">
        <div>
          <span className={ui.label}>Gecikme (tüm saatler kaydırılır)</span>
          <div className="flex flex-wrap items-center gap-3">
            <Segmented<string>
              fit
              value={DELAYS.includes(delay) ? String(delay) : null}
              onChange={(v) => setDelay(Number(v))}
              options={DELAYS.map((d) => ({ value: String(d), label: d === 0 ? 'Yok' : d > 0 ? `+${d} dk` : `${d} dk` }))}
            />
            <label className="flex items-center gap-2 text-[14px]">
              <input type="number" className={`${inputFixed} h-10 w-24`} value={delay} min={-180} max={600} step={5} onChange={(e) => setDelay(Math.round(Number(e.target.value) || 0))} aria-label="Gecikme (dakika)" />
              dk
            </label>
          </div>
        </div>

        <L10nInput label="Misafire not (alternatif rota, hava durumu …)" value={note} onChange={setNote} maxLength={300} placeholder={{ tr: 'Örn. Rüzgâr nedeniyle bugün Kış Limanı yerine Mavi Koy’a gidiyoruz.', en: '' }} />

        <div>
          <span className={ui.label}>Öğle yemeği</span>
          <div className="flex flex-wrap items-center gap-3">
            <Segmented<'standard' | 'custom' | 'none'>
              fit
              value={lunchMode}
              onChange={setLunchMode}
              options={[
                { value: 'standard', label: 'Standart' },
                { value: 'custom', label: 'Bugüne özel saat' },
                { value: 'none', label: 'Bugün yok' },
              ]}
            />
            {lunchMode === 'custom' && (
              <span className="flex items-center gap-2 text-[14px]">
                <input type="time" className={`${inputFixed} h-10 w-28`} value={lunch.start} onChange={(e) => setLunch({ ...lunch, start: e.target.value })} aria-label="Öğle başlangıç" />–
                <input type="time" className={`${inputFixed} h-10 w-28`} value={lunch.end} onChange={(e) => setLunch({ ...lunch, end: e.target.value })} aria-label="Öğle bitiş" />
              </span>
            )}
            {lunchMode === 'standard' && data.standard.lunch && (
              <span className="text-[13.5px] text-[#646b75]">
                {data.standard.lunch.start}–{data.standard.lunch.end} (gecikme uygulanır)
              </span>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <Toggle checked={customStops} onChange={setCustomStops} label="Durakları bu güne özel düzenle (ekle, çıkar, sırala, saat değiştir)" />
          {customStops && <StopEditor stops={stops} onChange={setStops} coves={coves} />}
        </div>

        <Toggle checked={cancelled} onChange={setCancelled} label="Bugün tur yapılmıyor (portal programı göstermez, notu gösterir)" />

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={save} disabled={saving !== null} className={ui.btnPrimary} data-testid="day-save">
            {saving === 'save' && <Loader2 className="h-4 w-4 animate-spin" />} Kaydet
          </button>
          {o && (
            <button type="button" onClick={reset} disabled={saving !== null} className={ui.btnSecondary}>
              {saving === 'reset' && <Loader2 className="h-4 w-4 animate-spin" />} Standart programa döndür
            </button>
          )}
        </div>
      </fieldset>
      {past && <p className="mt-3 text-[13.5px] text-[#646b75]">Geçmiş günler değiştirilemez.</p>}

      <h3 className="mt-8 text-[14px] font-semibold text-[#16191d]">Misafirin göreceği program{draft.cancelled ? ' (iptal)' : ''}</h3>
      <ProgramTable program={preview} />
    </Section>
  )
}

function ProgramTable({ program }: { program: EffectiveProgram | DayProgram }) {
  const timings = stopTimings(program.stops)
  return (
    <table className="mt-2 w-full max-w-3xl text-[14px]">
      <thead className="border-b border-[#e9ebee]">
        <tr>
          <th className={`${ui.th} w-20`}>Varış</th>
          <th className={`${ui.th} w-24`}>Ayrılış</th>
          <th className={ui.th}>Durak</th>
          <th className={ui.th}>Not</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#eef0f2]">
        {program.stops.map((s, i) => (
          <tr key={s.id}>
            <td className={`${ui.td} tabular-nums font-medium`}>{s.time}</td>
            <td className={`${ui.td} tabular-nums text-[#646b75]`}>
              {s.kind === 'stop' ? `${fromMin(timings[i].depart)}${s.departAt ? '' : ' (tahmini)'}` : '—'}
            </td>
            <td className={ui.td}>
              {s.title.tr}
              {s.title.en && <span className="text-[#8a919a]"> · {s.title.en}</span>}
            </td>
            <td className={`${ui.td} text-[#646b75]`}>
              {[s.swim && 'Yüzme', s.lunch && program.lunch && `Öğle ${program.lunch.start}–${program.lunch.end}`].filter(Boolean).join(' · ')}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// ─── Duyurular ───────────────────────────────────────────────────────────────

function Announcements({ disabled }: { disabled: boolean }) {
  const list = useAdminData<{ announcements: Announcement[]; serverTime: string }>(disabled ? null : '/api/admin/onboard/announcements')
  const [text, setText] = useState<L10n>(EMPTY)
  const [level, setLevel] = useState<'info' | 'warning'>('info')
  const [duration, setDuration] = useState('120')
  const [busy, setBusy] = useState(false)

  const post = async () => {
    setBusy(true)
    const r = await adminFetch('/api/admin/onboard/announcements', { method: 'POST', body: { textTr: text.tr, textEn: text.en || null, level, durationMin: Number(duration) } })
    setBusy(false)
    if (!r.ok) return list.setError(r.error)
    setText(EMPTY)
    void list.reload()
  }
  const act = async (a: Announcement, op: 'end' | 'delete') => {
    const r = op === 'delete' ? await adminFetch(`/api/admin/onboard/announcements/${a.id}`, { method: 'DELETE' }) : await adminFetch(`/api/admin/onboard/announcements/${a.id}`, { method: 'PATCH', body: { endNow: true } })
    if (!r.ok) list.setError(r.error)
    void list.reload()
  }
  const now = Date.now()
  const status = (a: Announcement) =>
    !a.isActive || Date.parse(a.endsAt) <= now ? (
      <StatusDot tone="muted">Bitti</StatusDot>
    ) : Date.parse(a.startsAt) > now ? (
      <StatusDot tone="info">Planlandı</StatusDot>
    ) : (
      <StatusDot tone="good">Yayında</StatusDot>
    )

  return (
    <Section title="Canlı duyurular" aside="Portalın ana ekranında ve programda görünür">
      <fieldset disabled={disabled} className="space-y-4 disabled:opacity-60">
        <L10nInput label="Duyuru" value={text} onChange={setText} multiline maxLength={400} placeholder={{ tr: 'Örn. Mercan Adası’nda yüzme molası 20 dakika uzatıldı.', en: '' }} />
        <div className="flex flex-wrap items-end gap-3">
          <label>
            <span className={ui.label}>Görünüm</span>
            <Segmented<'info' | 'warning'> fit value={level} onChange={setLevel} options={[{ value: 'info', label: 'Bilgi' }, { value: 'warning', label: 'Uyarı' }]} />
          </label>
          <label>
            <span className={ui.label}>Yayın süresi</span>
            <select className={`${inputFixed} w-40`} value={duration} onChange={(e) => setDuration(e.target.value)}>
              <option value="30">30 dakika</option>
              <option value="60">1 saat</option>
              <option value="120">2 saat</option>
              <option value="240">4 saat</option>
              <option value="480">8 saat</option>
              <option value="720">12 saat</option>
            </select>
          </label>
          <button type="button" onClick={post} disabled={busy || !text.tr.trim()} className={ui.btnPrimary} data-testid="announcement-post">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Yayınla
          </button>
        </div>
      </fieldset>
      {list.error && <div className="mt-3"><Alert>{list.error}</Alert></div>}
      {list.data && list.data.announcements.length > 0 && (
        <table className="mt-5 w-full text-[14px]">
          <thead className="border-b border-[#e9ebee]">
            <tr>
              <th className={ui.th}>Duyuru</th>
              <th className={`${ui.th} w-28`}>Durum</th>
              <th className={`${ui.th} w-48`}>Yayın</th>
              <th className={`${ui.th} w-32`} />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef0f2]">
            {list.data.announcements.map((a) => (
              <tr key={a.id} className="align-top">
                <td className={ui.td}>
                  <p className={a.level === 'warning' ? 'font-medium text-amber-800' : ''}>{a.text.tr}</p>
                  {a.text.en && <p className="text-[13px] text-[#8a919a]">{a.text.en}</p>}
                  <p className="mt-0.5 text-[12.5px] text-[#8a919a]">{a.createdBy}</p>
                </td>
                <td className={ui.td}>{status(a)}</td>
                <td className={`${ui.td} text-[#646b75]`}>
                  {fmtDateTime(a.startsAt)} – {fmtDateTime(a.endsAt).split(' ').pop()}
                </td>
                <td className={`${ui.td} whitespace-nowrap text-right`}>
                  {a.isActive && Date.parse(a.endsAt) > now && (
                    <button type="button" className={ui.btnGhost} onClick={() => act(a, 'end')}>
                      Yayından kaldır
                    </button>
                  )}
                  <button type="button" className={ui.btnGhost} onClick={() => act(a, 'delete')}>
                    Sil
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Section>
  )
}

// ─── Standart program ────────────────────────────────────────────────────────

function StandardProgram({ data, disabled, onSaved, onError }: { data: SettingsPayload; disabled: boolean; onSaved: (t: string) => void; onError: (e: string) => void }) {
  const custom = !!data.saved.standard_program
  const [editing, setEditing] = useState(false)
  const [stops, setStops] = useState<ProgramStop[]>(data.content.standard.stops)
  const [lunch, setLunch] = useState(data.content.standard.lunch ?? { start: '12:30', end: '13:15' })
  const [hasLunch, setHasLunch] = useState(!!data.content.standard.lunch)
  const [busy, setBusy] = useState(false)

  const save = async (value: unknown, text: string) => {
    setBusy(true)
    const r = await adminFetch('/api/admin/onboard/settings', { method: 'PATCH', body: { section: 'standard_program', value } })
    setBusy(false)
    if (!r.ok) return onError(r.error)
    setEditing(false)
    onSaved(text)
  }

  return (
    <Section
      title="Standart program"
      aside={custom ? <StatusDot tone="warn">Yönetimde düzenlendi</StatusDot> : <StatusDot tone="muted">Sitedeki tur programından (Sanity)</StatusDot>}
    >
      <p className="mb-3 max-w-3xl text-[14px] text-[#646b75]">
        Her gün otomatik uygulanan program. Varsayılan olarak sitedeki “{'Çeşme Adalar & Koylar Turu'}” programı kullanılır; Studio’da değişen program portala da yansır.
        Ayrılış saatleri yazılmazsa bir sonraki durağa 15 dakika kala ayrılış varsayılır. Öğle yemeği penceresi sitedeki programdan tahmin edilir; gerçek saate göre düzeltebilirsiniz.
      </p>
      {!editing ? (
        <>
          <ProgramTable program={data.content.standard} />
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={ui.btnSecondary} onClick={() => setEditing(true)} disabled={disabled}>
              Düzenle
            </button>
            {custom && (
              <button type="button" className={ui.btnGhost} disabled={busy || disabled} onClick={() => save(null, 'Standart program sitedeki programa döndürüldü.')}>
                Sitedeki programa dön
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <StopEditor stops={stops} onChange={setStops} coves={data.content.coves} />
          <div className="flex flex-wrap items-center gap-3">
            <Toggle checked={hasLunch} onChange={setHasLunch} label="Öğle yemeği" />
            {hasLunch && (
              <span className="flex items-center gap-2 text-[14px]">
                <input type="time" className={`${inputFixed} h-10 w-28`} value={lunch.start} onChange={(e) => setLunch({ ...lunch, start: e.target.value })} aria-label="Öğle başlangıç" />–
                <input type="time" className={`${inputFixed} h-10 w-28`} value={lunch.end} onChange={(e) => setLunch({ ...lunch, end: e.target.value })} aria-label="Öğle bitiş" />
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" className={ui.btnPrimary} disabled={busy} onClick={() => save({ stops: normalizeStops(stops), lunch: hasLunch ? lunch : null }, 'Standart program kaydedildi.')}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Kaydet
            </button>
            <button type="button" className={ui.btnSecondary} onClick={() => setEditing(false)}>
              Vazgeç
            </button>
          </div>
        </div>
      )}
    </Section>
  )
}
