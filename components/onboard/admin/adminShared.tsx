'use client'

import { useCallback, useEffect, useState } from 'react'
import { Alert, ui } from '@/components/staff/staffUi'
import type { L10n } from '@/lib/onboard/types'

/** `ui.input` w-full taşır ve derlenmiş CSS'te w-24 gibi sınıfları ezer; sabit genişlikli alanlar bunu kullanır. */
export const inputFixed = ui.input.replace(/\bw-full\b/, '').trim()

export async function adminFetch<T = Record<string, unknown>>(
  url: string,
  init?: { method?: string; body?: unknown },
): Promise<{ ok: true; data: T } | { ok: false; error: string; setupRequired: boolean }> {
  try {
    const res = await fetch(url, {
      method: init?.method ?? 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, error: data.error || 'İşlem yapılamadı.', setupRequired: !!data.setupRequired }
    return { ok: true, data: data as T }
  } catch {
    return { ok: false, error: 'Bağlantı hatası.', setupRequired: false }
  }
}

/** GET + yeniden yükleme; hata ve kurulum uyarısı. */
export function useAdminData<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [setupRequired, setSetupRequired] = useState(false)
  const load = useCallback(async () => {
    if (!url) return
    const r = await adminFetch<T>(url)
    if (r.ok) {
      setData(r.data)
      setError(null)
    } else {
      setError(r.error)
      setSetupRequired(r.setupRequired)
    }
  }, [url])
  useEffect(() => {
    void load()
  }, [load])
  return { data, setData, error, setError, setupRequired, reload: load }
}

export function SetupAlert({ show }: { show: boolean }) {
  if (!show) return null
  return (
    <Alert tone="warn">
      <p className="font-medium">Kurulum gerekli</p>
      <p className="mt-0.5">
        Supabase SQL Editor’de <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">docs/supabase-onboard.sql</code> dosyasını bir kez çalıştırın
        (önce <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">docs/supabase-qr-menu.sql</code>). Kurulana kadar portal sitedeki standart programla çalışır;
        ayarlar, duyurular ve concierge kaydedilemez.
      </p>
    </Alert>
  )
}

/** Türkçe + İngilizce alan çifti. */
export function L10nInput({
  label,
  value,
  onChange,
  multiline = false,
  maxLength = 400,
  placeholder,
}: {
  label: string
  value: L10n
  onChange: (v: L10n) => void
  multiline?: boolean
  maxLength?: number
  placeholder?: L10n
}) {
  const Field = multiline ? 'textarea' : 'input'
  const cls = multiline ? `${ui.input} h-auto min-h-[72px] resize-y py-2.5` : ui.input
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block">
        <span className={ui.label}>{label} · Türkçe</span>
        <Field className={cls} value={value.tr} maxLength={maxLength} placeholder={placeholder?.tr} onChange={(e) => onChange({ ...value, tr: e.target.value })} />
      </label>
      <label className="block">
        <span className={ui.label}>{label} · İngilizce</span>
        <Field className={cls} value={value.en} maxLength={maxLength} placeholder={placeholder?.en || 'Boş kalırsa Türkçesi gösterilir'} onChange={(e) => onChange({ ...value, en: e.target.value })} />
      </label>
    </div>
  )
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className={`inline-flex cursor-pointer items-center gap-2.5 text-[14px] ${disabled ? 'opacity-50' : ''}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? 'bg-primary' : 'bg-[#cfd4da]'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </button>
      <span>{label}</span>
    </label>
  )
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
}
