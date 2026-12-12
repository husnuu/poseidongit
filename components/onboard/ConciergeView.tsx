'use client'

import { Loader2, MapPin, QrCode, Siren, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CONCIERGE_LABELS, ONBOARD_LIMITS } from '@/lib/onboard/config'
import type { ConciergeServiceKey, ConciergeStatus, CustomerConciergeRequest, L10n } from '@/lib/onboard/types'
import type { OnboardText } from '@/lib/onboard/text'
import { loadPendingRequest, loadRequestRefs, newKey, rememberRequest, savePendingRequest } from './clientStore'
import { INK, MUTED, NAVY, Notice, OK, PRIMARY, SERVICE_ICON } from './ui'

type Req = CustomerConciergeRequest & { mine: boolean }
const OPEN: ConciergeStatus[] = ['new', 'accepted', 'in_progress']

type Props = {
  code: string | null
  locationName: string | null
  services: ConciergeServiceKey[]
  locale: 'tr' | 'en'
  t: OnboardText
  loc: (v: L10n) => string
  emergency: L10n
  preset: { service: ConciergeServiceKey; note: string } | null
  onPresetUsed: () => void
  onOpenCount?: (n: number) => void
}

export function ConciergeView({ code, locationName, services, locale, t, loc, emergency, preset, onPresetUsed, onOpenCount }: Props) {
  const [requests, setRequests] = useState<Req[] | null>(null)
  const [listError, setListError] = useState(false)
  const [sheet, setSheet] = useState<{ service: ConciergeServiceKey; note: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [flash, setFlash] = useState<{ tone: 'ok' | 'info' | 'warning'; text: string } | null>(null)
  const timer = useRef(0)

  const load = useCallback(async () => {
    if (!code) return
    const refs = loadRequestRefs(code)
      .map((r) => `${r.id}.${r.k}`)
      .join(',')
    try {
      const res = await fetch(`/api/onboard/concierge?code=${encodeURIComponent(code)}${refs ? `&refs=${encodeURIComponent(refs)}` : ''}`, { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as { requests: Req[] }
      setRequests(data.requests)
      setListError(false)
    } catch {
      setListError(true)
    }
  }, [code])

  // Açık talep varken 5 sn'de bir, yoksa 20 sn'de bir sorulur (sekme açıkken).
  useEffect(() => {
    if (!code) return
    let stop = false
    const tick = async () => {
      if (document.visibilityState === 'visible') await load()
      if (stop) return
      const hasOpen = (latest.current ?? []).some((r) => OPEN.includes(r.status))
      timer.current = window.setTimeout(tick, hasOpen ? 5_000 : 20_000)
    }
    void tick()
    const onOnline = () => void load()
    window.addEventListener('online', onOnline)
    return () => {
      stop = true
      window.clearTimeout(timer.current)
      window.removeEventListener('online', onOnline)
    }
  }, [code, load])

  const latest = useRef<Req[] | null>(null)
  latest.current = requests

  const openByService = new Map<ConciergeServiceKey, Req>()
  for (const r of requests ?? []) if (OPEN.includes(r.status) && !openByService.has(r.service)) openByService.set(r.service, r)

  useEffect(() => {
    onOpenCount?.((requests ?? []).filter((r) => r.mine && OPEN.includes(r.status)).length)
  }, [requests, onOpenCount])

  useEffect(() => {
    if (preset && code && services.includes(preset.service)) {
      setSheet({ service: preset.service, note: preset.note })
      onPresetUsed()
    }
  }, [preset, code, services, onPresetUsed])

  const send = async () => {
    if (!sheet || !code || busy) return
    setBusy(true)
    setError(null)
    const pending = loadPendingRequest(code, sheet.service) ?? { clientKey: newKey(), code, service: sheet.service, note: sheet.note, at: Date.now() }
    savePendingRequest({ ...pending, note: sheet.note })
    try {
      const res = await fetch('/api/onboard/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, service: sheet.service, note: sheet.note.trim() || null, clientKey: pending.clientKey, locale }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 429 && data.code === 'cooldown') {
        savePendingRequest(null)
        const s = Number(data.secondsLeft) || 60
        setSheet(null)
        setFlash({ tone: 'warning', text: t.cooldown(s >= 60 ? t.minutes(Math.ceil(s / 60)) : locale === 'en' ? `${s} s` : `${s} sn`) })
        return
      }
      if (!res.ok) {
        setError(
          data.code === 'not_available'
            ? t.serviceUnavailable
            : data.code === 'location_required'
              ? t.conciergeNeedsLocation
              : locale === 'tr' && res.status < 500 && typeof data.error === 'string'
                ? data.error
                : t.sendFailed,
        )
        return
      }
      savePendingRequest(null)
      if (data.duplicate) {
        setSheet(null)
        setFlash({ tone: 'info', text: t.duplicate })
      } else if (data.request?.id && typeof data.token === 'string') {
        rememberRequest({ id: data.request.id, k: data.token, code, at: Date.now() })
        setSheet(null)
        setFlash({ tone: 'ok', text: t.requestSentTitle })
      } else {
        setError(t.notConfirmed)
        return
      }
      await load()
    } catch {
      // Bağlantı koptu: talebin ulaşıp ulaşmadığı bilinmiyor; başarılı GÖSTERİLMEZ. Aynı anahtarla yeniden denenir.
      setError(navigator.onLine ? t.notConfirmed : t.sendFailed)
    } finally {
      setBusy(false)
    }
  }

  const cancel = async (r: Req) => {
    const ref = loadRequestRefs(code ?? '').find((x) => x.id === r.id)
    if (!ref) return
    try {
      const res = await fetch(`/api/onboard/concierge/${r.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ k: ref.k, action: 'cancel' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFlash({ tone: 'warning', text: res.status === 409 ? t.cannotCancel : t.sendFailed })
      }
    } catch {
      setFlash({ tone: 'warning', text: t.sendFailed })
    }
    await load()
  }

  useEffect(() => {
    if (!flash) return
    const id = window.setTimeout(() => setFlash(null), 6000)
    return () => window.clearTimeout(id)
  }, [flash])

  const time = (iso: string | null) =>
    iso ? new Date(iso).toLocaleTimeString(locale === 'en' ? 'en-GB' : 'tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }) : ''

  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-4">
      {!code ? (
        <div className="rounded-[22px] border border-zinc-200 px-5 py-6 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e8f0fa]" style={{ color: NAVY }}>
            <QrCode className="h-7 w-7" aria-hidden />
          </span>
          <p className="mt-4 text-[16px] leading-relaxed" style={{ color: INK }}>{t.conciergeNeedsLocation}</p>
        </div>
      ) : (
        <>
          <div className="flex items-start gap-3 rounded-2xl bg-[#f2f7fc] px-4 py-3.5">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0" style={{ color: PRIMARY }} aria-hidden />
            <div className="min-w-0">
              <p className="text-[16px] font-semibold" style={{ color: INK }}>{locationName}</p>
              <p className="mt-0.5 text-[14px] leading-snug" style={{ color: MUTED }}>{t.conciergeIntro}</p>
            </div>
          </div>

          {flash && (
            <div className="mt-3">
              <Notice tone={flash.tone}>{flash.text}</Notice>
            </div>
          )}

          <ul className="mt-4 grid grid-cols-1 gap-2.5">
            {services.map((s) => {
              const Icon = SERVICE_ICON[s]
              const open = openByService.get(s)
              return (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null)
                      setSheet({ service: s, note: loadPendingRequest(code, s)?.note ?? '' })
                    }}
                    disabled={!!open}
                    className="flex w-full items-center gap-4 rounded-[20px] border border-zinc-200 bg-white px-4 py-4 text-left transition-[transform,box-shadow] active:scale-[0.99] disabled:bg-[#f7f9fb] enabled:hover:shadow-md"
                    data-testid={`concierge-${s}`}
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: NAVY }}>
                      <Icon className="h-6 w-6" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-semibold" style={{ color: INK }}>{loc(CONCIERGE_LABELS[s])}</span>
                      {open && (
                        <span className="mt-0.5 flex items-center gap-1.5 text-[13.5px] font-medium" style={{ color: PRIMARY }}>
                          <span className="h-2 w-2 rounded-full" style={{ background: PRIMARY }} aria-hidden />
                          {t.requestStatus[open.status]}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>

          {(requests?.length ?? 0) > 0 && (
            <section className="mt-7" aria-live="polite">
              <h2 className="mb-2 text-[15px] font-semibold" style={{ color: INK }}>{t.yourRequests}</h2>
              <ul className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200" data-testid="concierge-requests">
                {requests!.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold" style={{ color: INK }}>
                        {loc(CONCIERGE_LABELS[r.service])}
                        {r.mine && <span className="ml-2 text-[12.5px] font-medium" style={{ color: MUTED }}>· {t.fromThisDevice}</span>}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[13.5px]" style={{ color: r.status === 'done' ? OK : r.status === 'cancelled' ? MUTED : PRIMARY }}>
                        <span className="h-2 w-2 rounded-full" style={{ background: 'currentColor' }} aria-hidden />
                        {t.requestStatus[r.status]}
                        <span style={{ color: MUTED }}>· {time(r.doneAt ?? r.acceptedAt ?? r.createdAt)}</span>
                      </p>
                      {r.mine && r.note && <p className="mt-0.5 truncate text-[13px] italic" style={{ color: MUTED }}>{r.note}</p>}
                    </div>
                    {r.mine && r.status === 'new' && (
                      <button type="button" onClick={() => cancel(r)} className="shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold text-zinc-700 ring-1 ring-zinc-200">
                        {t.cancelRequest}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {listError && <p className="mt-3 text-[13.5px]" style={{ color: MUTED }}>{t.orderStatusOffline}</p>}
        </>
      )}

      <section className="mt-7 rounded-2xl border border-rose-200 bg-rose-50/60 px-4 py-3.5">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-rose-900">
          <Siren className="h-[18px] w-[18px]" aria-hidden />
          {t.emergencyTitle}
        </p>
        <p className="mt-1 text-[14.5px] leading-relaxed text-rose-950">{loc(emergency)}</p>
      </section>

      {sheet && code && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-labelledby="concierge-sheet-title">
          <div className="absolute inset-0 bg-[#0b1520]/55" aria-hidden onClick={() => !busy && setSheet(null)} />
          <div className="relative mx-auto w-full max-w-xl animate-[onboardSheet_.22s_ease-out] rounded-t-[26px] bg-white px-5 pb-[max(18px,env(safe-area-inset-bottom))] pt-4 shadow-2xl motion-reduce:animate-none">
            <div className="flex items-center justify-between gap-3">
              <h2 id="concierge-sheet-title" className="text-[19px] font-semibold" style={{ color: INK }}>{loc(CONCIERGE_LABELS[sheet.service])}</h2>
              <button type="button" onClick={() => !busy && setSheet(null)} className="-mr-1.5 flex h-10 w-10 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100" aria-label={t.close}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-[14px]" style={{ color: MUTED }}>
              <MapPin className="h-4 w-4" aria-hidden />
              {locationName}
            </p>
            <label className="mt-4 block">
              <span className="text-[14px] font-medium" style={{ color: INK }}>{t.noteLabel}</span>
              <textarea
                value={sheet.note}
                onChange={(e) => setSheet({ ...sheet, note: e.target.value.slice(0, ONBOARD_LIMITS.conciergeNoteMax) })}
                rows={2}
                maxLength={ONBOARD_LIMITS.conciergeNoteMax}
                placeholder={t.notePlaceholder}
                className="mt-1.5 w-full resize-none rounded-xl border border-zinc-300 px-3.5 py-3 text-[16px] outline-none focus:border-[#2168b8] focus:ring-2 focus:ring-[#2168b8]/15"
              />
            </label>
            {error && (
              <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[14px] text-rose-900" role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={send}
              disabled={busy}
              className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-full text-[17px] font-semibold text-white disabled:opacity-60"
              style={{ background: NAVY }}
              data-testid="concierge-send"
            >
              {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
              {busy ? t.sending : t.send}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
