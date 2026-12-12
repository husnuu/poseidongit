'use client'

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { ui } from '@/components/staff/staffUi'
import type { CoveGuide, ProgramStop } from '@/lib/onboard/types'

/** İlk satır kalkış, son satır varış; aradakiler durak. */
export function normalizeStops(stops: ProgramStop[]): ProgramStop[] {
  return stops.map((s, i) => ({
    ...s,
    kind: i === 0 ? 'departure' : i === stops.length - 1 ? 'arrival' : 'stop',
    swim: i === 0 || i === stops.length - 1 ? false : !!s.swim,
    lunch: i === 0 || i === stops.length - 1 ? false : !!s.lunch,
    departAt: s.departAt || null,
  }))
}

function newId() {
  return `n${Math.random().toString(36).slice(2, 9)}`
}

export function StopEditor({ stops, onChange, coves }: { stops: ProgramStop[]; onChange: (s: ProgramStop[]) => void; coves: CoveGuide[] }) {
  const set = (i: number, patch: Partial<ProgramStop>) => onChange(stops.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= stops.length) return
    const next = [...stops]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  const remove = (i: number) => onChange(stops.filter((_, j) => j !== i))
  const add = () => {
    const at = Math.max(1, stops.length - 1)
    const next = [...stops]
    next.splice(at, 0, { id: newId(), time: '', kind: 'stop', title: { tr: '', en: '' }, description: { tr: '', en: '' }, swim: true, lunch: false, departAt: null })
    onChange(next)
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-[14px]">
          <thead className="border-b border-[#e9ebee]">
            <tr>
              <th className={`${ui.th} w-[92px]`}>Varış</th>
              <th className={`${ui.th} w-[92px]`}>Ayrılış</th>
              <th className={ui.th}>Durak · Türkçe</th>
              <th className={ui.th}>İngilizce</th>
              <th className={`${ui.th} w-[150px]`}>Koy rehberi</th>
              <th className={`${ui.th} w-[120px]`}>Özellik</th>
              <th className={`${ui.th} w-[100px]`} />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef0f2]">
            {stops.map((s, i) => {
              const edge = i === 0 || i === stops.length - 1
              return (
                <tr key={s.id} className="align-top">
                  <td className={ui.td}>
                    <input type="time" className={`${ui.input} h-10 px-2`} value={s.time} onChange={(e) => set(i, { time: e.target.value })} aria-label={`${i + 1}. satır saat`} />
                    <p className="mt-1 text-[12px] text-[#8a919a]">{i === 0 ? 'Kalkış' : i === stops.length - 1 ? 'Varış' : `${i}. durak`}</p>
                  </td>
                  <td className={ui.td}>
                    {!edge && (
                      <input
                        type="time"
                        className={`${ui.input} h-10 px-2`}
                        value={s.departAt ?? ''}
                        onChange={(e) => set(i, { departAt: e.target.value || null })}
                        aria-label={`${i + 1}. satır ayrılış`}
                        title="Boş bırakılırsa bir sonraki durağa 15 dk kala ayrılış varsayılır"
                      />
                    )}
                  </td>
                  <td className={ui.td}>
                    <input className={`${ui.input} h-10`} value={s.title.tr} onChange={(e) => set(i, { title: { ...s.title, tr: e.target.value } })} maxLength={80} aria-label={`${i + 1}. satır ad`} />
                    <details className="mt-1">
                      <summary className="cursor-pointer text-[12.5px] text-[#646b75]">Açıklama</summary>
                      <textarea className={`${ui.input} mt-1 h-auto min-h-[64px] py-2`} value={s.description.tr} maxLength={600} onChange={(e) => set(i, { description: { ...s.description, tr: e.target.value } })} />
                    </details>
                  </td>
                  <td className={ui.td}>
                    <input className={`${ui.input} h-10`} value={s.title.en} onChange={(e) => set(i, { title: { ...s.title, en: e.target.value } })} maxLength={80} aria-label={`${i + 1}. satır İngilizce ad`} />
                    <details className="mt-1">
                      <summary className="cursor-pointer text-[12.5px] text-[#646b75]">Description</summary>
                      <textarea className={`${ui.input} mt-1 h-auto min-h-[64px] py-2`} value={s.description.en} maxLength={600} onChange={(e) => set(i, { description: { ...s.description, en: e.target.value } })} />
                    </details>
                  </td>
                  <td className={ui.td}>
                    {!edge && (
                      <select
                        className={`${ui.input} h-10 px-2`}
                        value={s.coveSlug ?? ''}
                        onChange={(e) => {
                          const c = coves.find((x) => x.slug === e.target.value)
                          set(i, { coveSlug: c?.slug ?? null, imageUrl: c?.imageUrl ?? s.imageUrl ?? null })
                        }}
                      >
                        <option value="">—</option>
                        {coves.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.title.tr}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className={`${ui.td} text-[13px]`}>
                    {!edge && (
                      <div className="space-y-1">
                        <label className="flex items-center gap-1.5">
                          <input type="checkbox" checked={!!s.swim} onChange={(e) => set(i, { swim: e.target.checked })} /> Yüzme
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input type="checkbox" checked={!!s.lunch} onChange={(e) => set(i, { lunch: e.target.checked })} /> Öğle yemeği
                        </label>
                      </div>
                    )}
                  </td>
                  <td className={`${ui.td} whitespace-nowrap text-right`}>
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={ui.iconBtn} aria-label="Yukarı taşı">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === stops.length - 1} className={ui.iconBtn} aria-label="Aşağı taşı">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => remove(i)} disabled={stops.length <= 2} className={ui.iconBtn} aria-label="Durağı kaldır">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={add} className={`${ui.btnGhost} mt-2`} disabled={stops.length >= 20}>
        <Plus className="h-4 w-4" /> Durak ekle
      </button>
    </div>
  )
}
