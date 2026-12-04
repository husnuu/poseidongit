'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { TourOption } from '@/types/adminBookings'
import { adminFetchInit } from '@/lib/adminRequestInit'
import TicketSaleForm, { type SaleResult } from '@/components/biletci/TicketSaleForm'
import MySales from '@/components/biletci/MySales'
import SaleSuccessCard from '@/components/biletci/SaleSuccessCard'
import { PageHeader, StaffHeader, StaffLoginScreen, formatDateLong, ui } from '@/components/staff/staffUi'

const AGENT_TOKEN_STORAGE_KEY = 'poseidon_agent_token'
const AGENT_EMAIL_STORAGE_KEY = 'poseidon_agent_email'
const AGENT_NAME_STORAGE_KEY = 'poseidon_agent_name'

type Tab = 'sell' | 'sales'

/**
 * Biletçi paneli (/biletci): bilet kesme + günlük satışlar.
 * Giriş: admin panelindeki Personel sayfasında açılan biletçi hesabı (veya eski AGENT_LOGIN_EMAIL).
 */
export default function BiletciPortalPage() {
  const [token, setToken] = useState('')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [booting, setBooting] = useState(true)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loggingIn, setLoggingIn] = useState(false)
  const [tours, setTours] = useState<TourOption[]>([])
  const [toursLoading, setToursLoading] = useState(false)
  const [tab, setTab] = useState<Tab>('sell')
  const [lastSale, setLastSale] = useState<SaleResult | null>(null)
  const [salesRefresh, setSalesRefresh] = useState(0)

  useEffect(() => {
    try {
      const t = window.sessionStorage.getItem(AGENT_TOKEN_STORAGE_KEY)?.trim()
      if (t) {
        setToken(t)
        setEmail(window.sessionStorage.getItem(AGENT_EMAIL_STORAGE_KEY)?.trim() ?? '')
        setName(window.sessionStorage.getItem(AGENT_NAME_STORAGE_KEY)?.trim() ?? '')
      }
    } catch {
      /* sessionStorage kapalı */
    }
    setBooting(false)
  }, [])

  const logout = useCallback((message?: string) => {
    setToken('')
    setEmail('')
    setName('')
    setTours([])
    setLastSale(null)
    setTab('sell')
    if (message) setLoginError(message)
    try {
      window.sessionStorage.removeItem(AGENT_TOKEN_STORAGE_KEY)
      window.sessionStorage.removeItem(AGENT_EMAIL_STORAGE_KEY)
      window.sessionStorage.removeItem(AGENT_NAME_STORAGE_KEY)
    } catch {
      /* no-op */
    }
  }, [])

  const onUnauthorized = useCallback(() => logout('Oturum süresi doldu veya hesap kapatıldı. Tekrar giriş yapın.'), [logout])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    setToursLoading(true)
    fetch('/api/admin/tours', adminFetchInit({}, { bearerToken: token, adminEmail: email || null }))
      .then(async (res) => {
        if (res.status === 401) {
          onUnauthorized()
          return
        }
        const data = await res.json().catch(() => ({}))
        if (!cancelled) setTours(Array.isArray(data.tours) ? data.tours : [])
      })
      .catch(() => {
        if (!cancelled) setTours([])
      })
      .finally(() => {
        if (!cancelled) setToursLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [token, email, onUnauthorized])

  const login = async (em: string, password: string) => {
    setLoginError(null)
    setLoggingIn(true)
    try {
      const res = await fetch('/api/admin/agent/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: em, password }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; token?: string; email?: string; name?: string | null }
      if (!res.ok || !data.token) {
        setLoginError(data.error || 'Giriş yapılamadı.')
        return
      }
      const nm = data.name?.trim() || ''
      setToken(data.token)
      setEmail(data.email ?? em)
      setName(nm)
      try {
        window.sessionStorage.setItem(AGENT_TOKEN_STORAGE_KEY, data.token)
        window.sessionStorage.setItem(AGENT_EMAIL_STORAGE_KEY, data.email ?? em)
        window.sessionStorage.setItem(AGENT_NAME_STORAGE_KEY, nm)
      } catch {
        /* no-op */
      }
    } catch {
      setLoginError('Bağlantı hatası.')
    } finally {
      setLoggingIn(false)
    }
  }

  if (booting) return <div className={ui.page} />

  if (!token) {
    return (
      <StaffLoginScreen
        panelLabel="Biletçi"
        title="Biletçi girişi"
        subtitle="Personel hesabınızla giriş yapın."
        error={loginError}
        submitting={loggingIn}
        onSubmit={login}
      />
    )
  }

  const displayName = name || email
  const todayLabel = formatDateLong(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' }))

  const changeTab = (t: Tab) => {
    setTab(t)
    if (t === 'sales') setSalesRefresh((n) => n + 1)
  }

  return (
    <div className={ui.page} style={{ fontFamily: 'var(--font-family)' }}>
      <StaffHeader<Tab>
        panelLabel="Biletçi"
        userName={displayName}
        onLogout={() => logout()}
        tabs={[
          { value: 'sell', label: 'Yeni bilet' },
          { value: 'sales', label: 'Satışlarım' },
        ]}
        tab={tab}
        onTab={changeTab}
      />

      <main className="mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-6 sm:pt-8">
        {!(tab === 'sell' && lastSale) && (
          <div className="mb-6">
            <PageHeader title={tab === 'sell' ? 'Yeni bilet' : 'Satışlarım'} subtitle={tab === 'sell' ? todayLabel : undefined} />
          </div>
        )}
        {tab === 'sales' && (
          <MySales authToken={token} agentEmail={email} refreshKey={salesRefresh} onUnauthorized={onUnauthorized} />
        )}
        {tab === 'sell' && lastSale && (
          <SaleSuccessCard
            sale={lastSale}
            onNew={() => setLastSale(null)}
            onSales={() => {
              setLastSale(null)
              changeTab('sales')
            }}
          />
        )}
        {toursLoading ? (
          tab === 'sell' && !lastSale ? (
            <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-[#646b75]">
              <Loader2 className="h-4 w-4 animate-spin" /> Turlar yükleniyor…
            </div>
          ) : null
        ) : (
          // Form bağlı kalır: yeni bilette seçili tur ve tarih korunur.
          <div className={tab === 'sell' && !lastSale ? '' : 'hidden'}>
            <TicketSaleForm
              tours={tours}
              authToken={token}
              agentEmail={email}
              onUnauthorized={onUnauthorized}
              onSold={(r) => {
                setLastSale(r)
                setSalesRefresh((n) => n + 1)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            />
          </div>
        )}
      </main>
    </div>
  )
}
