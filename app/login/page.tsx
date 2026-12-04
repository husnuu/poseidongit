'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Alert, LoginShell, ui } from '@/components/staff/staffUi'

export default function LoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [panelToken, setPanelToken] = useState('')
  const [requiresPanelToken, setRequiresPanelToken] = useState(false)
  const [loginConfigLoaded, setLoginConfigLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/admin/session/login-config', { method: 'GET' })
        const data = (await res.json().catch(() => ({}))) as { requiresPanelToken?: boolean }
        if (!cancelled) {
          setRequiresPanelToken(!!data.requiresPanelToken)
          setLoginConfigLoaded(true)
        }
      } catch {
        if (!cancelled) {
          setRequiresPanelToken(true)
          setLoginConfigLoaded(true)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const redirectTo = useMemo(() => {
    const from = searchParams.get('from')?.trim()
    if (!from || !from.startsWith('/')) return '/admin/bookings'
    return from
  }, [searchParams])

  const queryError = searchParams.get('error')

  const queryErrorMessage = useMemo(() => {
    if (queryError === 'forbidden') return 'Bu hesap admin paneline erişemiyor.'
    if (queryError === 'session') return 'Oturum süresi doldu (1 saat). Lütfen tekrar giriş yapın.'
    if (queryError === 'idle')
      return '10 dakika boyunca işlem yapılmadığı için oturum güvenlik nedeniyle kapatıldı. Tekrar giriş yapın.'
    if (queryError === 'config')
      return 'Sunucu yapılandırması eksik (.env içinde ADMIN_JWT_SECRET, en az 24 karakter).'
    return null
  }, [queryError])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || !password) return
    if (requiresPanelToken && !panelToken.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/session/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(panelToken.trim() ? { panelToken: panelToken.trim() } : {}),
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setError(data.error || 'Giriş başarısız.')
        setSubmitting(false)
        return
      }
      router.replace(redirectTo)
    } catch {
      setError('Bağlantı hatası.')
      setSubmitting(false)
    }
  }

  return (
    <LoginShell panelLabel="Yönetim" title="Yönetim paneli" subtitle="Rezervasyonlar, gün sonu, personel ve partnerler.">
      <form onSubmit={onSubmit} className="space-y-4">
        {(queryErrorMessage || error) && <Alert tone="warn">{error ?? queryErrorMessage}</Alert>}
        <div>
          <label className={ui.label} htmlFor="admin-email">E-posta</label>
          <input
            id="admin-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={ui.input}
            autoComplete="email"
            required
          />
        </div>
        <div>
          <label className={ui.label} htmlFor="admin-password">Şifre</label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={ui.input}
            autoComplete="current-password"
            required
          />
        </div>
        {loginConfigLoaded && requiresPanelToken && (
          <div>
            <label className={ui.label} htmlFor="admin-panel-token">Panel güvenlik anahtarı</label>
            <input
              id="admin-panel-token"
              type="password"
              value={panelToken}
              onChange={(e) => setPanelToken(e.target.value)}
              className={`${ui.input} font-mono text-sm`}
              autoComplete="off"
              required
              placeholder="Sunucuda tanımlı ADMIN_LOGIN_TOKEN"
            />
          </div>
        )}
        <button type="submit" disabled={submitting || !loginConfigLoaded} className={`${ui.btnPrimary} w-full`}>
          {submitting ? 'Giriş yapılıyor…' : !loginConfigLoaded ? 'Yükleniyor…' : 'Giriş yap'}
        </button>
        <p className="pt-1 text-center text-sm">
          <Link href="/" className="text-[#646b75] hover:text-[#16191d]">
            Siteye dön
          </Link>
        </p>
      </form>
    </LoginShell>
  )
}
