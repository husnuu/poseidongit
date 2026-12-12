'use client'

import { Download, ExternalLink, Loader2, Printer } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, PageHeader, Section, Segmented, StatusDot, ui } from '@/components/staff/staffUi'
import {
  QR_DECK_SUGGESTIONS,
  QR_LOCATION_KINDS,
  QR_LOCATION_KIND_LABELS,
  QR_SECTION_SUGGESTIONS,
  locationDisplayName,
  type QrLocationKind,
} from '@/lib/qrMenu/config'
import type { QrLocation } from '@/lib/qrMenu/types'

type Loc = QrLocation & { url: string }
type Mode = 'single' | 'bulk'

const emptySingle = { section: '', deck: '', kind: 'yatak' as QrLocationKind, label: '' }
const emptyBulk = { section: '', deck: '', kind: 'yatak' as QrLocationKind, prefix: 'Yatak', start: 1, count: 10, pad: 2 }

export default function AdminQrLocations() {
  const [locations, setLocations] = useState<Loc[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [setupRequired, setSetupRequired] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>('single')
  const [single, setSingle] = useState(emptySingle)
  const [bulk, setBulk] = useState(emptyBulk)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [sectionFilter, setSectionFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [edit, setEdit] = useState(emptySingle)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/qr-menu/locations', { credentials: 'include', cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setSetupRequired(!!data.setupRequired)
        setError(data.error || 'Konumlar alınamadı.')
        return
      }
      setError(null)
      setSetupRequired(false)
      setLocations(data.locations)
    } catch {
      setError('Bağlantı hatası.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const sections = useMemo(() => Array.from(new Set((locations ?? []).map((l) => l.section))).sort((a, b) => a.localeCompare(b, 'tr')), [locations])
  const sectionOptions = Array.from(new Set([...QR_SECTION_SUGGESTIONS, ...sections]))
  const deckOptions = Array.from(new Set([...QR_DECK_SUGGESTIONS, ...(locations ?? []).map((l) => l.deck).filter((d): d is string => !!d)]))

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr')
    return (locations ?? []).filter(
      (l) => (sectionFilter === 'all' || l.section === sectionFilter) && (!q || locationDisplayName(l).toLocaleLowerCase('tr').includes(q)),
    )
  }, [locations, sectionFilter, query])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    setNotice(null)
    try {
      const body =
        mode === 'single'
          ? { section: single.section, deck: single.deck || null, kind: single.kind, label: single.label }
          : { bulk: { ...bulk, deck: bulk.deck || null } }
      const res = await fetch('/api/admin/qr-menu/locations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFormError(data.error || 'Eklenemedi.')
        return
      }
      const created: Loc[] = data.locations
      setNotice(created.length === 1 ? `${locationDisplayName(created[0])} eklendi.` : `${created.length} konum eklendi: ${created[0].label} – ${created[created.length - 1].label}.`)
      setSelected(new Set(created.map((l) => l.id)))
      if (mode === 'single') setSingle((s) => ({ ...s, label: '' }))
      await load()
    } catch {
      setFormError('Bağlantı hatası.')
    } finally {
      setSaving(false)
    }
  }

  const patch = async (l: Loc, body: Record<string, unknown>) => {
    setBusyId(l.id)
    setNotice(null)
    try {
      const res = await fetch(`/api/admin/qr-menu/locations/${l.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setNotice(data.error || 'Kaydedilemedi.')
        return false
      }
      setLocations((list) => list?.map((x) => (x.id === l.id ? data.location : x)) ?? null)
      return true
    } finally {
      setBusyId(null)
    }
  }

  const bulkPatch = async (body: Record<string, unknown>, text: string) => {
    const targets = (locations ?? []).filter((l) => selected.has(l.id))
    for (const l of targets) await patch(l, body)
    setNotice(`${targets.length} konum: ${text}`)
  }

  const allVisibleSelected = visible.length > 0 && visible.every((l) => selected.has(l.id))
  const toggleAll = () =>
    setSelected((s) => {
      const next = new Set(s)
      if (allVisibleSelected) visible.forEach((l) => next.delete(l.id))
      else visible.forEach((l) => next.add(l.id))
      return next
    })
  const selIds = Array.from(selected).join(',')

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Konumlar ve QR kodlar"
        subtitle="Her yatak, loca, masa ve şezlong için kalıcı bir QR kod. Konumun adını değiştirmek QR kodu değiştirmez; menü ve fiyat değişince yeniden basmaya gerek yoktur."
      />

      {setupRequired && (
        <Alert tone="warn">
          <p className="font-medium">Kurulum gerekli</p>
          <p className="mt-0.5">
            Supabase SQL Editor’de <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">docs/supabase-qr-menu.sql</code> dosyasını bir kez çalıştırın, sonra bu sayfayı yenileyin.
          </p>
        </Alert>
      )}

      <Section first title="Yeni konum">
        <div className="mb-4 max-w-xs">
          <Segmented<Mode> value={mode} onChange={setMode} options={[{ value: 'single', label: 'Tek konum' }, { value: 'bulk', label: 'Toplu ekle' }]} />
        </div>
        <datalist id="qr-sections">{sectionOptions.map((s) => <option key={s} value={s} />)}</datalist>
        <datalist id="qr-decks">{deckOptions.map((d) => <option key={d} value={d} />)}</datalist>
        <form onSubmit={create} className="space-y-3">
          <div className={`grid gap-3 ${mode === 'single' ? 'md:grid-cols-[1fr_0.8fr_0.8fr_1fr_auto]' : 'md:grid-cols-[1fr_0.8fr_0.8fr_1fr_0.5fr_0.5fr_auto]'} md:items-end`}>
            <label>
              <span className={ui.label}>Bölüm / sınıf</span>
              <input
                list="qr-sections"
                className={ui.input}
                value={mode === 'single' ? single.section : bulk.section}
                onChange={(e) => (mode === 'single' ? setSingle({ ...single, section: e.target.value }) : setBulk({ ...bulk, section: e.target.value }))}
                placeholder="First Class"
                required
              />
            </label>
            <label>
              <span className={ui.label}>Kat</span>
              <input
                list="qr-decks"
                className={ui.input}
                value={mode === 'single' ? single.deck : bulk.deck}
                onChange={(e) => (mode === 'single' ? setSingle({ ...single, deck: e.target.value }) : setBulk({ ...bulk, deck: e.target.value }))}
                placeholder="2. Kat"
              />
            </label>
            <label>
              <span className={ui.label}>Tür</span>
              <select
                className={ui.input}
                value={mode === 'single' ? single.kind : bulk.kind}
                onChange={(e) => {
                  const kind = e.target.value as QrLocationKind
                  if (mode === 'single') setSingle({ ...single, kind })
                  else setBulk({ ...bulk, kind, prefix: QR_LOCATION_KIND_LABELS[kind] })
                }}
              >
                {QR_LOCATION_KINDS.map((k) => (
                  <option key={k} value={k}>{QR_LOCATION_KIND_LABELS[k]}</option>
                ))}
              </select>
            </label>
            {mode === 'single' ? (
              <label>
                <span className={ui.label}>Konum adı</span>
                <input className={ui.input} value={single.label} onChange={(e) => setSingle({ ...single, label: e.target.value })} placeholder="Yatak 01" required />
              </label>
            ) : (
              <>
                <label>
                  <span className={ui.label}>Ad öneki</span>
                  <input className={ui.input} value={bulk.prefix} onChange={(e) => setBulk({ ...bulk, prefix: e.target.value })} required />
                </label>
                <label>
                  <span className={ui.label}>İlk no</span>
                  <input type="number" min={0} max={9999} className={ui.input} value={bulk.start} onChange={(e) => setBulk({ ...bulk, start: Number(e.target.value) })} required />
                </label>
                <label>
                  <span className={ui.label}>Adet</span>
                  <input type="number" min={1} max={200} className={ui.input} value={bulk.count} onChange={(e) => setBulk({ ...bulk, count: Number(e.target.value) })} required />
                </label>
              </>
            )}
            <button type="submit" disabled={saving} className={ui.btnPrimary}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} {mode === 'single' ? 'Ekle' : 'Toplu ekle'}
            </button>
          </div>
          {mode === 'bulk' && (
            <p className="text-[13px] text-[#646b75]">
              Önizleme: {bulk.section || 'Bölüm'} – {bulk.prefix} {String(bulk.start).padStart(bulk.pad, '0')} … {bulk.prefix}{' '}
              {String(bulk.start + Math.max(1, bulk.count) - 1).padStart(bulk.pad, '0')}
            </p>
          )}
          {formError && <Alert>{formError}</Alert>}
        </form>
      </Section>

      {notice && <Alert tone="info">{notice}</Alert>}
      {error && !setupRequired && <Alert>{error}</Alert>}

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={ui.sectionTitle}>
            Konumlar <span className="font-normal tabular-nums text-[#646b75]">{locations?.length ?? ''}</span>
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select className={`${ui.input} h-9 w-auto text-[14px]`} value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} aria-label="Bölüm">
              <option value="all">Tüm bölümler</option>
              {sections.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input className={`${ui.input} h-9 w-48 text-[14px]`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ara" aria-label="Konum ara" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-y border-[#e9ebee] bg-[#fafbfc] px-3 py-2 text-[14px]">
          <span className="mr-2 text-[#646b75]">{selected.size} seçili</span>
          <a className={`${ui.btnGhost} ${selected.size ? '' : 'pointer-events-none opacity-40'}`} href={`/api/admin/qr-menu/qr-zip?format=png&ids=${selIds}`}>
            <Download className="h-4 w-4" /> PNG (ZIP)
          </a>
          <a className={`${ui.btnGhost} ${selected.size ? '' : 'pointer-events-none opacity-40'}`} href={`/api/admin/qr-menu/qr-zip?format=svg&ids=${selIds}`}>
            <Download className="h-4 w-4" /> SVG (ZIP)
          </a>
          <a className={`${ui.btnGhost} ${selected.size ? '' : 'pointer-events-none opacity-40'}`} href={`/admin/qr-menu/yazdir?ids=${selIds}`} target="_blank" rel="noopener noreferrer">
            <Printer className="h-4 w-4" /> Baskı sayfası
          </a>
          <span className="mx-1 h-5 w-px bg-[#e3e6ea]" aria-hidden />
          <button type="button" disabled={!selected.size || busyId !== null} onClick={() => bulkPatch({ orderingEnabled: false }, 'sipariş alımı kapatıldı.')} className={ui.btnGhost}>
            Siparişe kapat
          </button>
          <button type="button" disabled={!selected.size || busyId !== null} onClick={() => bulkPatch({ orderingEnabled: true }, 'sipariş alımı açıldı.')} className={ui.btnGhost}>
            Siparişe aç
          </button>
          <button type="button" disabled={!selected.size || busyId !== null} onClick={() => bulkPatch({ isActive: false }, 'pasife alındı.')} className={ui.btnGhost}>
            Pasife al
          </button>
          <button type="button" disabled={!selected.size || busyId !== null} onClick={() => bulkPatch({ isActive: true }, 'aktif edildi.')} className={ui.btnGhost}>
            Aktif et
          </button>
          <a className={`${ui.btnGhost} ml-auto`} href="/api/admin/qr-menu/qr-zip?format=both">
            <Download className="h-4 w-4" /> Tüm aktif konumlar (PNG + SVG)
          </a>
        </div>

        {!locations && !error && (
          <p className="flex items-center gap-2 py-8 text-sm text-[#646b75]">
            <Loader2 className="h-4 w-4 animate-spin" /> Yükleniyor…
          </p>
        )}

        {locations && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-[14px]">
              <thead className="border-b border-[#e9ebee]">
                <tr>
                  <th className={`${ui.th} w-8`}>
                    <input type="checkbox" checked={allVisibleSelected} onChange={toggleAll} aria-label="Tümünü seç" className="h-4 w-4 accent-[#2168b8]" />
                  </th>
                  <th className={ui.th}>QR</th>
                  <th className={ui.th}>Konum</th>
                  <th className={ui.th}>Kat</th>
                  <th className={ui.th}>Tür</th>
                  <th className={ui.th}>Durum</th>
                  <th className={ui.th}>Sipariş</th>
                  <th className={ui.th} />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef0f2]">
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-[#646b75]">Henüz konum yok. Yukarıdan ekleyin.</td>
                  </tr>
                )}
                {visible.map((l) =>
                  editId === l.id ? (
                    <tr key={l.id} className="bg-[#fafbfc]">
                      <td className={ui.td} />
                      <td className={ui.td} colSpan={7}>
                        <form
                          className="grid gap-3 md:grid-cols-[1fr_0.7fr_0.8fr_1fr_auto_auto] md:items-end"
                          onSubmit={async (e) => {
                            e.preventDefault()
                            if (await patch(l, { section: edit.section, deck: edit.deck || null, kind: edit.kind, label: edit.label })) setEditId(null)
                          }}
                        >
                          <label>
                            <span className={ui.label}>Bölüm</span>
                            <input list="qr-sections" className={ui.input} value={edit.section} onChange={(e) => setEdit({ ...edit, section: e.target.value })} required />
                          </label>
                          <label>
                            <span className={ui.label}>Kat</span>
                            <input list="qr-decks" className={ui.input} value={edit.deck} onChange={(e) => setEdit({ ...edit, deck: e.target.value })} />
                          </label>
                          <label>
                            <span className={ui.label}>Tür</span>
                            <select className={ui.input} value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as QrLocationKind })}>
                              {QR_LOCATION_KINDS.map((k) => (
                                <option key={k} value={k}>{QR_LOCATION_KIND_LABELS[k]}</option>
                              ))}
                            </select>
                          </label>
                          <label>
                            <span className={ui.label}>Konum adı</span>
                            <input className={ui.input} value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} required />
                          </label>
                          <button type="submit" disabled={busyId === l.id} className={ui.btnPrimary}>Kaydet</button>
                          <button type="button" onClick={() => setEditId(null)} className={ui.btnSecondary}>Vazgeç</button>
                          <p className="text-[13px] text-[#646b75] md:col-span-6">QR kod aynı kalır ({l.url}).</p>
                        </form>
                      </td>
                    </tr>
                  ) : (
                    <tr key={l.id} className={l.isActive ? '' : 'text-[#8a919a]'}>
                      <td className={ui.td}>
                        <input
                          type="checkbox"
                          checked={selected.has(l.id)}
                          onChange={() =>
                            setSelected((s) => {
                              const next = new Set(s)
                              if (next.has(l.id)) next.delete(l.id)
                              else next.add(l.id)
                              return next
                            })
                          }
                          aria-label={`${locationDisplayName(l)} seç`}
                          className="h-4 w-4 accent-[#2168b8]"
                        />
                      </td>
                      <td className={`${ui.td} py-2`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/admin/qr-menu/locations/${l.id}/qr?format=png&size=200&inline=1`} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 rounded border border-[#eef0f2]" />
                      </td>
                      <td className={ui.td}>
                        <p className="font-medium text-[#16191d]">{locationDisplayName(l)}</p>
                        <p className="font-mono text-[12px] text-[#8a919a]">/q/{l.code}</p>
                      </td>
                      <td className={ui.td}>{l.deck ?? '—'}</td>
                      <td className={ui.td}>{QR_LOCATION_KIND_LABELS[l.kind]}</td>
                      <td className={ui.td}>
                        <button type="button" disabled={busyId === l.id} onClick={() => patch(l, { isActive: !l.isActive })} className="text-left" title="Değiştirmek için tıklayın">
                          <StatusDot tone={l.isActive ? 'good' : 'muted'}>{l.isActive ? 'Aktif' : 'Pasif'}</StatusDot>
                        </button>
                      </td>
                      <td className={ui.td}>
                        <button type="button" disabled={busyId === l.id || !l.isActive} onClick={() => patch(l, { orderingEnabled: !l.orderingEnabled })} className="text-left disabled:opacity-60" title="Değiştirmek için tıklayın">
                          <StatusDot tone={l.orderingEnabled && l.isActive ? 'good' : 'warn'}>{l.orderingEnabled ? 'Açık' : 'Kapalı'}</StatusDot>
                        </button>
                      </td>
                      <td className={`${ui.td} whitespace-nowrap text-right`}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditId(l.id)
                            setEdit({ section: l.section, deck: l.deck ?? '', kind: l.kind, label: l.label })
                          }}
                          className={ui.btnGhost}
                        >
                          Düzenle
                        </button>
                        <a href={`/api/admin/qr-menu/locations/${l.id}/qr?format=png`} className={ui.btnGhost}>PNG</a>
                        <a href={`/api/admin/qr-menu/locations/${l.id}/qr?format=svg`} className={ui.btnGhost}>SVG</a>
                        <a href={`/q/${l.code}`} target="_blank" rel="noopener noreferrer" className={ui.btnGhost} title="Müşteri görünümünü aç">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-[13px] text-[#646b75]">
          Pasif konumun QR kodu “kullanılamıyor” ekranı gösterir (yerinden kaldırılan yatak vb.). Siparişe kapalı konumda menü görünür, sipariş verilemez.
          Kayıtlar silinmez; geçmiş siparişler ve raporlar bozulmasın diye pasife alınır.
        </p>
      </section>
    </div>
  )
}
