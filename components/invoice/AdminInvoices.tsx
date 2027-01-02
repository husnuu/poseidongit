'use client'

import { Fragment, useCallback, useEffect, useState } from 'react'
import { useAdminAuth } from '@/components/admin/AdminAuthContext'
import { adminFetchInit } from '@/lib/adminRequestInit'
import { Alert, PageHeader, Section, StatusDot, formatTL, ui } from '@/components/staff/staffUi'

type Status = 'queued' | 'processing' | 'draft' | 'issuing' | 'issued' | 'needs_review' | 'error' | 'skipped'
type MailStatus = 'pending' | 'sent' | 'failed' | 'no_address'

type Invoice = {
  id: string
  bookingId: string | null
  createdAt: string
  recipient: string
  tckn: string | null
  kind: 'tour' | 'yacht'
  description: string
  amount: number
  vatRate: number | null
  status: Status
  message: string | null
  invoiceNo: string | null
  canIssue: boolean
  hasDraft: boolean
  mailStatus: MailStatus | null
}

type Data = {
  configured: boolean
  tableMissing: boolean
  redirectUri: string | null
  connection: {
    connected: boolean
    needsReauth: boolean
    needsCompany: boolean
    companyName: string | null
    lastError: string | null
  }
  companies: { id: string; name: string }[]
  vat: { tour: number | null; yacht: number | null }
  autoIssue: boolean
  invoices: Invoice[]
}

const STATUS: Record<Status, { label: string; tone: 'good' | 'bad' | 'warn' | 'info' | 'muted' }> = {
  queued: { label: 'Sırada', tone: 'info' },
  processing: { label: 'Oluşturuluyor', tone: 'info' },
  draft: { label: 'Taslak hazır', tone: 'info' },
  issuing: { label: 'Resmileşiyor', tone: 'info' },
  issued: { label: 'Kesildi', tone: 'good' },
  needs_review: { label: 'Onay bekliyor', tone: 'warn' },
  error: { label: 'Hata', tone: 'bad' },
  skipped: { label: 'Kesilmeyecek', tone: 'muted' },
}

const MAIL: Record<MailStatus, string> = {
  pending: 'E-posta gönderilecek',
  sent: 'E-posta gönderildi',
  failed: 'E-posta gönderilemedi',
  no_address: 'E-posta adresi yok',
}

const RETURN_MESSAGE: Record<string, { tone: 'info' | 'bad'; text: string }> = {
  tamam: { tone: 'info', text: 'Paraşüt hesabı bağlandı.' },
  hata: { tone: 'bad', text: 'Paraşüt hesabı bağlanamadı. Yeniden deneyin.' },
  iptal: { tone: 'bad', text: 'Bağlantı tamamlanmadı.' },
  oturum: { tone: 'bad', text: 'Yönetici oturumunuz kapanmış. Giriş yapıp yeniden bağlayın.' },
}

const OUTCOME: Record<string, string> = {
  draft: 'Fatura Paraşüt’te taslak olarak oluşturuldu.',
  issued: 'Fatura resmileşti.',
  issuing: 'Paraşüt resmi faturayı hazırlıyor. Hazır olunca müşteriye gönderilecek.',
  waiting: 'Fatura sırada bekliyor. Paraşüt bağlantısını ve KDV oranını kontrol edin.',
  busy: 'Bu fatura şu anda işleniyor.',
}

const actionBtn =
  'inline-flex h-9 items-center whitespace-nowrap rounded-md px-2.5 text-sm font-medium text-primary transition-colors hover:bg-[#f1f5fa] disabled:pointer-events-none disabled:opacity-50'

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
}

export default function AdminInvoices() {
  const { initializing, isAdmin, user } = useAdminAuth()
  const email = user?.email?.trim().toLowerCase() || null
  const init = useCallback((i: RequestInit = {}) => adminFetchInit(i, { adminEmail: email }), [email])

  const [data, setData] = useState<Data | null>(null)
  const [notice, setNotice] = useState<{ tone: 'info' | 'bad'; text: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [vatTour, setVatTour] = useState('')
  const [vatYacht, setVatYacht] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/invoices', init())
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`)
      const next = json as Data
      setData(next)
      setVatTour(next.vat.tour == null ? '' : String(next.vat.tour))
      setVatYacht(next.vat.yacht == null ? '' : String(next.vat.yacht))
    } catch (e) {
      setNotice({ tone: 'bad', text: e instanceof Error ? e.message : String(e) })
    }
  }, [init])

  useEffect(() => {
    if (!isAdmin) return
    void load()
  }, [isAdmin, load])

  // Resmileşmeyi bekleyen fatura varken liste kendiliğinden yenilenir.
  const waiting = !!data?.invoices.some((i) => i.status === 'processing' || i.status === 'issuing' || i.mailStatus === 'pending')
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, 15_000)
    return () => clearInterval(t)
  }, [waiting, load])

  // Paraşüt'ten dönüşteki sonuç bir kez gösterilir, adresten silinir.
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('parasut')
    if (!result) return
    setNotice(RETURN_MESSAGE[result] ?? null)
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  const post = async (key: string, body: Record<string, unknown>) => {
    setBusy(key)
    setNotice(null)
    try {
      const res = await fetch(
        '/api/admin/invoices',
        init({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      )
      const json = (await res.json().catch(() => ({}))) as { error?: string; url?: string; outcome?: string; mail?: string }
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`)
      if (json.url) {
        window.location.assign(json.url)
        return
      }
      await load()
      if (json.outcome && OUTCOME[json.outcome]) setNotice({ tone: 'info', text: OUTCOME[json.outcome] })
      if (json.mail) {
        setNotice(json.mail === 'sent' ? { tone: 'info', text: 'Fatura e-postası gönderildi.' } : { tone: 'bad', text: 'Fatura e-postası gönderilemedi.' })
      }
      if (body.action === 'vat') setNotice({ tone: 'info', text: 'KDV oranları kaydedildi.' })
    } catch (e) {
      setNotice({ tone: 'bad', text: e instanceof Error ? e.message : String(e) })
    }
    setBusy(null)
  }

  const disconnect = () => {
    if (!window.confirm('Paraşüt bağlantısı kaldırılsın mı? Yeniden bağlayana kadar fatura oluşturulmaz.')) return
    void post('disconnect', { action: 'disconnect' })
  }
  const approve = (inv: Invoice) => {
    if (!window.confirm(`${inv.recipient} için ${formatTL(inv.amount)} tutarında fatura oluşturulsun mu? Ödemeyi banka panelinden kontrol ettiğinizden emin olun.`)) return
    void post(inv.id, { action: 'approve', id: inv.id })
  }
  const skip = (inv: Invoice) => {
    const draft = inv.hasDraft ? ' Paraşüt’teki taslağı da elle silmeniz gerekir.' : ''
    if (!window.confirm(`${inv.recipient} için fatura kesilmesin mi?${draft}`)) return
    void post(inv.id, { action: 'skip', id: inv.id })
  }

  const issue = (inv: Invoice) => {
    if (!window.confirm(`${inv.recipient} için ${formatTL(inv.amount)} tutarındaki fatura resmileştirilip müşteriye e-posta ile gönderilsin mi? Resmi fatura sonradan silinemez, iptal işlemi gerekir.`)) return
    void post(inv.id, { action: 'issue', id: inv.id })
  }
  const setAuto = (enabled: boolean) => {
    const text = enabled
      ? 'Bundan sonraki kart ödemelerinin faturası kendiliğinden resmileşip müşteriye gönderilsin mi? Önce birkaç taslağı Paraşüt’te kontrol etmiş ve KDV oranlarını müşavirinize onaylatmış olmanız gerekir.'
      : 'Otomatik resmileştirme kapatılsın mı? Yeni faturalar taslak olarak bekler.'
    if (!window.confirm(text)) return
    void post('auto', { action: 'auto_issue', enabled })
  }

  if (initializing || !isAdmin) return null

  const c = data?.connection
  const vatMissing = !!data && (data.vat.tour == null || data.vat.yacht == null)
  const vatChanged = !!data && (vatTour !== String(data.vat.tour ?? '') || vatYacht !== String(data.vat.yacht ?? ''))

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Faturalar"
        subtitle="Kart ödemesi onaylanınca, karttan çekilen tutar kadar fatura Paraşüt’te hazırlanır."
      />
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      {!data ? (
        <p className={`text-sm ${ui.muted}`}>Yükleniyor…</p>
      ) : (
        <>
          <Section title="Paraşüt bağlantısı" first>
            {!data.configured ? (
              <p className={`text-sm ${ui.muted}`}>
                Paraşüt anahtarları henüz tanımlı değil. Kurulum adımları docs/PARASUT_KURULUM.md dosyasında.
              </p>
            ) : data.tableMissing ? (
              <p className={`text-sm ${ui.muted}`}>
                Veritabanı tabloları eksik. Supabase’de docs/supabase-parasut.sql dosyasını çalıştırın.
              </p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  {c?.connected ? (
                    <StatusDot tone="good">Bağlı</StatusDot>
                  ) : c?.needsCompany ? (
                    <StatusDot tone="warn">Firma seçin</StatusDot>
                  ) : (
                    <StatusDot tone="bad">{c?.needsReauth ? 'Yeniden bağlanmalı' : 'Bağlı değil'}</StatusDot>
                  )}
                  {c?.companyName ? <p className="text-[15px] text-[#16191d]">{c.companyName}</p> : null}
                  {c?.lastError ? <p className={`text-sm ${ui.muted}`}>{c.lastError}</p> : null}
                  {!c?.connected && data.redirectUri ? (
                    <p className={`break-all text-sm ${ui.muted}`}>Dönüş adresi: {data.redirectUri}</p>
                  ) : null}
                </div>
                {c?.needsCompany ? (
                  <div className="flex flex-wrap gap-2">
                    {data.companies.map((f) => (
                      <button key={f.id} type="button" disabled={!!busy} className={ui.btnSecondary} onClick={() => post('company', { action: 'company', companyId: f.id })}>
                        {f.name}
                      </button>
                    ))}
                    {data.companies.length === 0 ? (
                      <button type="button" disabled={!!busy} className={ui.btnSecondary} onClick={() => void load()}>
                        Firmaları yeniden yükle
                      </button>
                    ) : null}
                  </div>
                ) : c?.connected ? (
                  <button type="button" disabled={!!busy} className={ui.btnGhost} onClick={disconnect}>
                    Bağlantıyı kaldır
                  </button>
                ) : (
                  <button type="button" disabled={!!busy} className={ui.btnPrimary} onClick={() => post('connect', { action: 'connect' })}>
                    Paraşüt hesabını bağla
                  </button>
                )}
              </div>
            )}
          </Section>

          {data.configured && !data.tableMissing ? (
            <Section title="KDV oranları">
              <div className="flex flex-wrap items-end gap-4">
                <VatSelect id="kdv-tur" label="Tekne turları" value={vatTour} onChange={setVatTour} />
                <VatSelect id="kdv-yat" label="Özel tekne kiralama" value={vatYacht} onChange={setVatYacht} />
                <button
                  type="button"
                  className={ui.btnSecondary}
                  disabled={!!busy || !vatChanged}
                  onClick={() => post('vat', { action: 'vat', tour: vatTour || null, yacht: vatYacht || null })}
                >
                  Kaydet
                </button>
              </div>
              <p className={`mt-3 text-sm ${ui.muted}`}>
                {vatMissing
                  ? 'Oranı seçilmeyen ödemelerin faturası sırada bekler. Doğru oranları mali müşavirinize sorun.'
                  : 'Çekilen tutar KDV dahildir; fatura toplamı bu tutara eşit olur.'}
              </p>
            </Section>
          ) : null}

          {data.configured && !data.tableMissing ? (
            <Section title="Resmileştirme ve e-posta">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 max-w-2xl space-y-1">
                  <StatusDot tone={data.autoIssue ? 'good' : 'muted'}>{data.autoIssue ? 'Otomatik' : 'Elle'}</StatusDot>
                  <p className={`text-sm ${ui.muted}`}>
                    {data.autoIssue
                      ? 'Fatura kendiliğinden e-Arşiv olarak kesilir ve PDF’i müşteriye ayrı bir e-posta ile gönderilir.'
                      : 'Faturalar taslak olarak bekler. Listeden “Resmileştir” dediğinizde e-Arşiv kesilir ve PDF’i müşteriye gönderilir.'}
                  </p>
                </div>
                <button type="button" disabled={!!busy || (!data.autoIssue && !c?.connected)} className={ui.btnSecondary} onClick={() => setAuto(!data.autoIssue)}>
                  {data.autoIssue ? 'Otomatiği kapat' : 'Otomatiğe geç'}
                </button>
              </div>
            </Section>
          ) : null}

          <Section title="Faturalar" aside={data.invoices.length ? `Son ${data.invoices.length} kayıt` : undefined}>
            {data.invoices.length === 0 ? (
              <p className={`text-sm ${ui.muted}`}>Henüz fatura yok. Kart ile ödenen ilk rezervasyonda burada görünür.</p>
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className={`border-b ${ui.divider}`}>
                      <th className={`${ui.th} hidden md:table-cell`}>Ödeme tarihi</th>
                      <th className={`${ui.th} max-md:pl-0`}>Alıcı</th>
                      <th className={`${ui.th} hidden md:table-cell`}>Açıklama</th>
                      <th className={`${ui.th} ${ui.num}`}>Tutar</th>
                      <th className={ui.th}>Durum</th>
                      <th className={`${ui.th} hidden md:table-cell`}>
                        <span className="sr-only">İşlem</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.invoices.map((inv) => {
                      const status = STATUS[inv.status]
                      const border = `border-b ${ui.divider}`
                      // İkinci satır: açıklama (varsa) ve telefonda düğmeler.
                      const line = inv.message ? '' : inv.canIssue || inv.status === 'issued' ? `md:border-b ${ui.divider}` : border
                      const actions = (
                        <>
                            {inv.status === 'error' ? (
                              <button type="button" disabled={!!busy} className={actionBtn} onClick={() => post(inv.id, { action: 'retry', id: inv.id })}>
                                {busy === inv.id ? 'Deneniyor…' : 'Tekrar dene'}
                              </button>
                            ) : null}
                            {inv.canIssue ? (
                              <button type="button" disabled={!!busy} className={actionBtn} onClick={() => issue(inv)}>
                                {busy === inv.id ? 'Gönderiliyor…' : 'Resmileştir'}
                              </button>
                            ) : null}
                            {inv.status === 'issued' ? (
                              <>
                                <a href={`/api/admin/invoices/pdf?id=${inv.id}`} target="_blank" rel="noopener" className={actionBtn}>
                                  PDF
                                </a>
                                {inv.mailStatus !== 'no_address' ? (
                                  <button type="button" disabled={!!busy} className={actionBtn} onClick={() => post(inv.id, { action: 'mail', id: inv.id })}>
                                    {busy === inv.id ? 'Gönderiliyor…' : inv.mailStatus === 'sent' ? 'Yeniden gönder' : 'E-postayı gönder'}
                                  </button>
                                ) : null}
                              </>
                            ) : null}
                            {inv.status === 'needs_review' || inv.status === 'skipped' ? (
                              <button type="button" disabled={!!busy} className={actionBtn} onClick={() => approve(inv)}>
                                {busy === inv.id ? 'Oluşturuluyor…' : 'Fatura oluştur'}
                              </button>
                            ) : null}
                            {inv.status === 'needs_review' || inv.status === 'error' ? (
                              <button type="button" disabled={!!busy} className={actionBtn} onClick={() => skip(inv)}>
                                Kesilmesin
                              </button>
                            ) : null}
                        </>
                      )
                      return (
                        <Fragment key={inv.id}>
                          <tr className={`align-top ${line}`}>
                            <td className={`${ui.td} hidden whitespace-nowrap tabular-nums md:table-cell`}>{formatDateTime(inv.createdAt)}</td>
                            <td className={`${ui.td} max-md:pl-0`}>
                              {inv.recipient}
                              <span className="block text-[13px] text-[#646b75] md:hidden">{formatDateTime(inv.createdAt)}</span>
                              <span className="block whitespace-nowrap text-[13px] text-[#646b75]">
                                {inv.tckn ? `T.C. ${inv.tckn}` : 'T.C. verilmedi'}
                              </span>
                            </td>
                            <td className={`${ui.td} hidden max-w-[320px] md:table-cell`}>{inv.description}</td>
                            <td className={`${ui.td} ${ui.num} whitespace-nowrap`}>
                              {formatTL(inv.amount)}
                              {inv.vatRate != null ? <span className="block text-[13px] text-[#646b75]">KDV %{inv.vatRate}</span> : null}
                            </td>
                            <td className={`${ui.td} whitespace-nowrap`}>
                              <StatusDot tone={(inv.status === 'draft' || inv.status === 'issued') && inv.message ? 'warn' : status.tone}>{status.label}</StatusDot>
                              {inv.invoiceNo ? <span className="block text-[13px] text-[#646b75]">{inv.invoiceNo}</span> : null}
                              {inv.status === 'issued' && inv.mailStatus ? (
                                <span className="block text-[13px] text-[#646b75]">{MAIL[inv.mailStatus]}</span>
                              ) : null}
                            </td>
                            <td className={`${ui.td} hidden whitespace-nowrap py-1.5 text-right md:table-cell`}>{actions}</td>
                          </tr>
                          {inv.message || inv.canIssue || inv.status === 'issued' ? (
                            <tr className={`${border} ${inv.message ? '' : 'md:hidden'}`}>
                              <td colSpan={6} className="pb-3 text-[13px] text-[#646b75]">
                                {inv.message}
                                <div className={`-ml-2.5 md:hidden ${inv.message ? '' : '-mt-3'}`}>{actions}</div>
                              </td>
                            </tr>
                          ) : null}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  )
}

function VatSelect({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="w-48">
      <label htmlFor={id} className={ui.label}>
        {label}
      </label>
      <select id={id} className={ui.input} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Seçilmedi</option>
        <option value="20">%20</option>
        <option value="10">%10</option>
        <option value="1">%1</option>
      </select>
    </div>
  )
}
