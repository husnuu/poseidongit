/**
 * GET /api/cron/invoices — günlük fatura görevi:
 *   1. Sırada bekleyen veya geçici hataya düşen faturaları yeniden dener
 *   2. Paraşüt bağlantısını canlı tutar (30 gün kullanılmayan erişim sona erer)
 *   3. Ödemesi tamamlanmamış rezervasyonlardan kalan T.C. kimlik numaralarını siler
 *
 * Tetikleme: Vercel Cron (vercel.json) — Authorization: Bearer CRON_SECRET
 */
import { NextRequest, NextResponse } from 'next/server'
import { isParasutConfigured } from '@/lib/parasut/config'
import { keepConnectionAlive, loadConnection } from '@/lib/parasut/connection'
import { purgeOldIdentities } from '@/lib/parasut/identity'
import { processDueInvoices } from '@/lib/parasut/invoices'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 300

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) return process.env.NODE_ENV !== 'production'
  return request.headers.get('authorization') === `Bearer ${secret}`
}

async function step<T>(name: string, fn: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await fn()
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    console.error(`[cron/invoices] ${name} başarısız`, { error })
    return { error }
  }
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isParasutConfigured()) return NextResponse.json({ ok: true, skipped: 'not_configured' })
  const setup = await step('kurulum', loadConnection)
  if ('tableMissing' in setup && setup.tableMissing) return NextResponse.json({ ok: true, skipped: 'table_missing' })
  const connection = await step('bağlantı', async () => ({ state: await keepConnectionAlive() }))
  const invoices = await step('faturalar', () => processDueInvoices(25))
  const identities = await step('kimlik temizliği', async () => ({ deleted: await purgeOldIdentities() }))
  const ok = ![setup, connection, invoices, identities].some((r) => typeof (r as { error?: unknown }).error === 'string')
  return NextResponse.json({ ok, connection, invoices, identities }, { status: ok ? 200 : 500 })
}
