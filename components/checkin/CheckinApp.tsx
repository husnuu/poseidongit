'use client'

import { useCallback, useEffect, useState } from 'react'
import type { StaffBookingView } from '@/lib/staff/bookingMoney'
import CheckinScanner from '@/components/checkin/CheckinScanner'
import PassengerList from '@/components/checkin/PassengerList'
import DailyReportView from '@/components/staff/DailyReportView'
import { PageHeader, StaffHeader, StaffLoginScreen, formatDateLong, ui } from '@/components/staff/staffUi'

type Tab = 'scan' | 'list' | 'report'
type Me = { name: string; isAdmin: boolean; today: string }

/**
 * Check-in paneli (/checkin): ayrı giriş. QR okut → ödeme tamamsa bindir, eksikse uyar
 * ve kalanı nakit/kart tahsil et. Günün yolcu listesi ve gün sonu raporu.
 */
export default function CheckinApp() {
  const [me, setMe] = useState<Me | null>(null)
  const [booting, setBooting] = useState(true)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loggingIn, setLoggingIn] = useState(false)
  const [tab, setTab] = useState<Tab>('scan')
  const [refreshKey, setRefreshKey] = useState(0)

  const loadMe = useCallback(async () => {
    try {
      const res = await fetch('/api/checkin/me', { credentials: 'include' })
      if (!res.ok) {
        setMe(null)
        return
      }
      setMe((await res.json()) as Me)
    } catch {
      setMe(null)
    } finally {
      setBooting(false)
    }
  }, [])

  useEffect(() => {
    void loadMe()
  }, [loadMe])

  const onUnauthorized = useCallback(() => {
    setMe(null)
    setLoginError('Oturum süresi doldu. Tekrar giriş yapın.')
  }, [])

  const login = async (email: string, password: string) => {
    setLoggingIn(true)
    setLoginError(null)
    try {
      const res = await fetch('/api/checkin/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setLoginError(data.error || 'Giriş yapılamadı.')
        return
      }
      await loadMe()
    } catch {
      setLoginError('Bağlantı hatası.')
    } finally {
      setLoggingIn(false)
    }
  }

  const logout = async () => {
    await fetch('/api/checkin/logout', { method: 'POST', credentials: 'include' }).catch(() => {})
    setMe(null)
  }

  const action = useCallback(
    async (body: Record<string, unknown>): Promise<{ booking?: StaffBookingView; error?: string }> => {
      try {
        const res = await fetch('/api/checkin/action', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        if (res.status === 401) {
          onUnauthorized()
          return { error: 'Oturum süresi doldu.' }
        }
        const data = await res.json().catch(() => ({}))
        if (!res.ok) return { error: data.error || 'İşlem yapılamadı.' }
        setRefreshKey((n) => n + 1)
        return { booking: data.booking }
      } catch {
        return { error: 'Bağlantı hatası.' }
      }
    },
    [onUnauthorized]
  )

  if (booting) return <div className={ui.page} />

  if (!me) {
    return (
      <StaffLoginScreen
        panelLabel="Check-in"
        title="Check-in girişi"
        subtitle="Yönetim paneli e-posta ve şifrenizle giriş yapın."
        error={loginError}
        submitting={loggingIn}
        onSubmit={login}
      />
    )
  }

  const titles: Record<Tab, string> = { scan: 'Bilet okut', list: 'Yolcular', report: 'Gün sonu' }

  return (
    <div className={ui.page} style={{ fontFamily: 'var(--font-family)' }}>
      <StaffHeader<Tab>
        panelLabel="Check-in"
        userName={me.name}
        onLogout={me.isAdmin ? undefined : logout}
        tabs={[
          { value: 'scan', label: 'Bilet okut' },
          { value: 'list', label: 'Yolcular' },
          { value: 'report', label: 'Gün sonu' },
        ]}
        tab={tab}
        onTab={setTab}
      />
      <main className="mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-6 sm:pt-8">
        <div className={`mb-6 ${tab === 'scan' ? 'mx-auto max-w-xl' : ''}`}>
          <PageHeader title={titles[tab]} subtitle={tab === 'scan' ? formatDateLong(me.today) : undefined} />
        </div>
        {tab === 'scan' && (
          <CheckinScanner today={me.today} onAction={action} onUnauthorized={onUnauthorized} onChanged={() => setRefreshKey((n) => n + 1)} />
        )}
        {tab === 'list' && <PassengerList today={me.today} refreshKey={refreshKey} onAction={action} onUnauthorized={onUnauthorized} />}
        {tab === 'report' && <DailyReportView key={refreshKey} onUnauthorized={onUnauthorized} initialDate={me.today} />}
      </main>
    </div>
  )
}
