'use client'

import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, Loader2 } from 'lucide-react'
import type { StaffRole, StaffUser } from '@/lib/staff/staffUsers'
import { Alert, PageHeader, Section, Segmented, StatusDot, formatTime, ui } from '@/components/staff/staffUi'

const ROLE_INFO: Record<StaffRole, { label: string; desc: string; href: string }> = {
  ticketer: { label: 'Biletçi', desc: 'Bilet keser, ödeme alır.', href: '/biletci' },
  checkin: { label: 'Check-in', desc: 'QR okutur, yolcu bindirir, kalan ödemeyi tahsil eder.', href: '/checkin' },
  bar: { label: 'Bar', desc: 'QR menü içecek siparişlerini hazırlar, bar ürünlerini satışa kapatır.', href: '/siparis' },
  kitchen: { label: 'Mutfak', desc: 'QR menü yiyecek siparişlerini hazırlar, mutfak ürünlerini satışa kapatır.', href: '/siparis' },
  service: { label: 'Servis', desc: 'Hazır siparişleri konumuna götürür, teslim edildi olarak işaretler.', href: '/siparis' },
}

/** Başlıktaki panel bağlantıları (bar, mutfak ve servis aynı ekranı kullanır). */
const PANEL_LINKS: { label: string; href: string }[] = [
  { label: 'Biletçi paneli', href: '/biletci' },
  { label: 'Check-in paneli', href: '/checkin' },
  { label: 'Bar / mutfak / servis ekranı', href: '/siparis' },
]

function lastLogin(iso: string | null): string {
  if (!iso) return 'Henüz giriş yok'
  const d = new Date(iso)
  return `${d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} ${formatTime(iso)}`
}

export default function AdminStaffPage() {
  const [users, setUsers] = useState<StaffUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [setupRequired, setSetupRequired] = useState(false)
  const [form, setForm] = useState({ role: 'ticketer' as StaffRole, name: '', email: '', password: '' })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/staff', { credentials: 'include' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setSetupRequired(!!data.setupRequired)
        setError(data.error || 'Liste yüklenemedi.')
        return
      }
      setSetupRequired(false)
      setUsers(Array.isArray(data.users) ? data.users : [])
    } catch {
      setError('Bağlantı hatası.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    setNotice(null)
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFormError(data.error || 'Hesap oluşturulamadı.')
        return
      }
      setNotice(`${data.user.name} eklendi. Giriş: ${data.user.email} · ${ROLE_INFO[data.user.role as StaffRole].href}`)
      setForm((f) => ({ ...f, name: '', email: '', password: '' }))
      await load()
    } catch {
      setFormError('Bağlantı hatası.')
    } finally {
      setSaving(false)
    }
  }

  const patch = async (u: StaffUser, body: Record<string, unknown>, okText: string) => {
    setBusyId(u.id)
    setNotice(null)
    try {
      const res = await fetch(`/api/admin/staff/${u.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setNotice(data.error || 'Güncellenemedi.')
        return
      }
      setNotice(okText)
      setUsers((prev) => prev.map((x) => (x.id === u.id ? data.user : x)))
    } finally {
      setBusyId(null)
    }
  }

  const resetPassword = (u: StaffUser) => {
    const pw = window.prompt(`${u.name} için yeni şifre (en az 8 karakter):`)
    if (!pw) return
    void patch(u, { password: pw }, `${u.name} şifresi değişti. Açık oturumları kapandı.`)
  }

  const sorted = [...users].sort(
    (a, b) => Number(b.isActive) - Number(a.isActive) || a.role.localeCompare(b.role) || a.name.localeCompare(b.name, 'tr')
  )

  const actions = (u: StaffUser) => (
    <div className="flex items-center justify-end gap-1">
      <button type="button" disabled={busyId === u.id} onClick={() => resetPassword(u)} className={ui.btnGhost}>
        Şifre değiştir
      </button>
      <button
        type="button"
        disabled={busyId === u.id}
        onClick={() => patch(u, { isActive: !u.isActive }, u.isActive ? `${u.name} pasife alındı.` : `${u.name} tekrar aktif.`)}
        className={`${ui.btnGhost} ${u.isActive ? 'hover:text-rose-600' : 'hover:text-emerald-700'}`}
      >
        {busyId === u.id && <Loader2 className="h-4 w-4 animate-spin" />}
        {u.isActive ? 'Pasife al' : 'Aktif et'}
      </button>
    </div>
  )

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Personel"
        subtitle="Biletçi, check-in, bar, mutfak ve servis hesapları. Her işlem personelin kendi adıyla kaydedilir."
        right={PANEL_LINKS.map((l) => (
          <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className={ui.btnGhost}>
            {l.label} <ArrowUpRight className="h-4 w-4" />
          </a>
        ))}
      />

      {setupRequired && (
        <Alert tone="warn">
          <p className="font-medium">Kurulum gerekli</p>
          <p className="mt-0.5">
            Supabase SQL Editor’de <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">docs/supabase-biletci-checkin.sql</code> dosyasını bir kez
            çalıştırın, sonra bu sayfayı yenileyin.
          </p>
        </Alert>
      )}

      <Section first title="Yeni hesap">
        <form onSubmit={create} className="space-y-4">
          <div className="max-w-xl">
            <p className={ui.label}>Rol</p>
            <Segmented<StaffRole>
              fit
              value={form.role}
              onChange={(r) => setForm((f) => ({ ...f, role: r }))}
              options={(Object.keys(ROLE_INFO) as StaffRole[]).map((r) => ({ value: r, label: ROLE_INFO[r].label }))}
            />
            <p className="mt-1.5 text-[13px] text-[#646b75]">{ROLE_INFO[form.role].desc}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
            <div>
              <label className={ui.label} htmlFor="st-name">Ad soyad</label>
              <input id="st-name" className={ui.input} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
            </div>
            <div>
              <label className={ui.label} htmlFor="st-email">E-posta</label>
              <input id="st-email" type="email" className={ui.input} value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
            </div>
            <div>
              <label className={ui.label} htmlFor="st-pw">
                Şifre <span className="font-normal text-[#8a919a]">· en az 8 karakter</span>
              </label>
              <input
                id="st-pw"
                type="text"
                className={ui.input}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                minLength={8}
                required
                autoComplete="new-password"
              />
            </div>
            <button type="submit" disabled={saving} className={ui.btnPrimary}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Hesap ekle
            </button>
          </div>
          {formError && <Alert>{formError}</Alert>}
        </form>
      </Section>

      {notice && <Alert tone="info">{notice}</Alert>}
      {error && !setupRequired && <Alert>{error}</Alert>}

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className={ui.sectionTitle}>Hesaplar</h2>
          {!loading && <p className="text-[13px] text-[#8a919a]">{users.filter((u) => u.isActive).length} aktif</p>}
        </div>
        {loading ? (
          <div className="flex justify-center border-y border-[#e9ebee] py-10">
            <Loader2 className="h-5 w-5 animate-spin text-[#8a919a]" />
          </div>
        ) : sorted.length === 0 ? (
          <p className="border-y border-[#e9ebee] py-10 text-center text-sm text-[#646b75]">Henüz hesap yok.</p>
        ) : (
          <>
            <ul className="divide-y divide-[#e9ebee] border-y border-[#e9ebee] md:hidden">
              {sorted.map((u) => (
                <li key={u.id} className={`py-3 ${u.isActive ? '' : 'opacity-60'}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium">{u.name}</p>
                    <span className="text-[13px] text-[#646b75]">{ROLE_INFO[u.role].label}</span>
                  </div>
                  <p className="truncate text-[13px] text-[#646b75]">{u.email}</p>
                  <div className="mt-1 flex items-center justify-between gap-3">
                    {u.isActive ? <StatusDot tone="good">Aktif</StatusDot> : <StatusDot tone="muted">Pasif</StatusDot>}
                    {actions(u)}
                  </div>
                </li>
              ))}
            </ul>
            <table className="hidden w-full text-sm md:table">
              <thead className="border-y border-[#e9ebee]">
                <tr>
                  <th className={ui.th}>Ad</th>
                  <th className={ui.th}>E-posta</th>
                  <th className={ui.th}>Rol</th>
                  <th className={ui.th}>Son giriş</th>
                  <th className={ui.th}>Durum</th>
                  <th className={ui.th}>
                    <span className="sr-only">İşlemler</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9ebee]">
                {sorted.map((u) => (
                  <tr key={u.id} className={u.isActive ? '' : 'text-[#8a919a]'}>
                    <td className={`${ui.td} font-medium`}>{u.name}</td>
                    <td className={`${ui.td} text-[#3b4149]`}>{u.email}</td>
                    <td className={ui.td}>{ROLE_INFO[u.role].label}</td>
                    <td className={`${ui.td} tabular-nums text-[#646b75]`}>{lastLogin(u.lastLoginAt)}</td>
                    <td className={ui.td}>{u.isActive ? <StatusDot tone="good">Aktif</StatusDot> : <StatusDot tone="muted">Pasif</StatusDot>}</td>
                    <td className={`${ui.td} py-1.5`}>{actions(u)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>
    </div>
  )
}
