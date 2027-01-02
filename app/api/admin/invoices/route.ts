/**
 * Admin — Paraşüt faturaları.
 *   GET  → bağlantı durumu, ayarlar, son faturalar
 *   POST { action: 'connect' }                          → Paraşüt giriş adresi
 *   POST { action: 'disconnect' }
 *   POST { action: 'company', companyId }
 *   POST { action: 'vat', tour, yacht }                 → KDV oranları (1 | 10 | 20 | null)
 *   POST { action: 'auto_issue', enabled }              → otomatik resmileştirme ve e-posta
 *   POST { action: 'retry' | 'approve' | 'skip' | 'issue' | 'mail', id }
 */
import { NextResponse, after } from 'next/server'
import { authorizeAdmin } from '@/lib/adminAuthServer'
import { listCompanies } from '@/lib/parasut/client'
import { isParasutConfigured, parasutConfig } from '@/lib/parasut/config'
import { beginConnect, disconnect, isConnected, loadConnection, saveConnection, vatRateFor } from '@/lib/parasut/connection'
import { ParasutError } from '@/lib/parasut/errors'
import {
  approveInvoice,
  issueInvoice,
  listInvoices,
  processDueInvoices,
  resendInvoiceMail,
  retryInvoice,
  skipInvoice,
} from '@/lib/parasut/invoices'
import { PARASUT_STATE_COOKIE } from '@/lib/parasut/stateCookie'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 120

const VAT_RATES = [1, 10, 20]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function failure(err: unknown, where: string) {
  const message = err instanceof Error ? err.message : String(err)
  console.error(`[admin/invoices] ${where}`, { message })
  const status = err instanceof ParasutError ? 502 : 500
  return NextResponse.json({ error: err instanceof ParasutError ? message : 'İşlem yapılamadı. Biraz sonra yeniden deneyin.' }, { status })
}

export async function GET(request: Request) {
  if (!(await authorizeAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const [{ row, tableMissing }, invoices] = await Promise.all([loadConnection(), listInvoices()])
    const connected = isConnected(row)
    // Hesap bağlı ama birden fazla firma varsa seçim listesi gerekir.
    const needsCompany = !!row?.refresh_token_enc && !row.needs_reauth && !row.company_id
    const companies = needsCompany ? await listCompanies().catch(() => []) : []
    if (connected) after(() => processDueInvoices(3, { waitMs: 15_000 }).catch((e) => console.error('[admin/invoices] sıra işlenemedi', e)))
    return NextResponse.json({
      configured: isParasutConfigured(),
      tableMissing: tableMissing || invoices.tableMissing,
      redirectUri: parasutConfig()?.redirectUri ?? null,
      connection: {
        connected,
        needsReauth: !!row?.needs_reauth,
        needsCompany,
        companyName: row?.company_name ?? null,
        lastError: row?.last_error ?? null,
      },
      companies,
      vat: { tour: row ? vatRateFor(row, 'tour') : null, yacht: row ? vatRateFor(row, 'yacht') : null },
      autoIssue: row?.auto_issue === true,
      invoices: invoices.items,
    })
  } catch (err) {
    return failure(err, 'liste okunamadı')
  }
}

export async function POST(request: Request) {
  if (!(await authorizeAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isParasutConfigured()) return NextResponse.json({ error: 'Paraşüt anahtarları tanımlı değil.' }, { status: 409 })
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const action = body?.action
  try {
    if (action === 'connect') {
      const { url, state } = await beginConnect()
      const res = NextResponse.json({ url })
      res.cookies.set(PARASUT_STATE_COOKIE, state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/api/parasut',
        maxAge: 600,
      })
      return res
    }
    if (action === 'disconnect') {
      await disconnect()
      return NextResponse.json({ ok: true })
    }
    if (action === 'company') {
      const company = (await listCompanies()).find((c) => c.id === String(body?.companyId ?? ''))
      if (!company) return NextResponse.json({ error: 'Firma bulunamadı.' }, { status: 400 })
      await saveConnection({ company_id: company.id, company_name: company.name })
      return NextResponse.json({ ok: true })
    }
    if (action === 'vat') {
      const rate = (v: unknown): number | null | undefined =>
        v === null || v === '' ? null : VAT_RATES.includes(Number(v)) ? Number(v) : undefined
      const tour = rate(body?.tour)
      const yacht = rate(body?.yacht)
      if (tour === undefined || yacht === undefined) return NextResponse.json({ error: 'KDV oranı geçersiz.' }, { status: 400 })
      await saveConnection({ vat_rate_tour: tour, vat_rate_yacht: yacht })
      return NextResponse.json({ ok: true })
    }
    if (action === 'auto_issue') {
      if (typeof body?.enabled !== 'boolean') return NextResponse.json({ error: 'Geçersiz işlem.' }, { status: 400 })
      await saveConnection({ auto_issue: body.enabled })
      return NextResponse.json({ ok: true })
    }
    if (action === 'retry' || action === 'approve' || action === 'skip' || action === 'issue' || action === 'mail') {
      const id = String(body?.id ?? '')
      if (!UUID.test(id)) return NextResponse.json({ error: 'Kayıt bulunamadı.' }, { status: 400 })
      if (action === 'skip') {
        await skipInvoice(id)
        return NextResponse.json({ ok: true })
      }
      if (action === 'mail') return NextResponse.json({ ok: true, mail: await resendInvoiceMail(id) })
      const run = { retry: retryInvoice, approve: approveInvoice, issue: issueInvoice }[action]
      const outcome = await run(id)
      return NextResponse.json({ ok: true, outcome })
    }
    return NextResponse.json({ error: 'Geçersiz işlem.' }, { status: 400 })
  } catch (err) {
    return failure(err, `${String(action)} başarısız`)
  }
}
