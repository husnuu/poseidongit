import { randomUUID } from 'crypto'
import { after } from 'next/server'
import { supabase } from '@/lib/supabase'
import { isYachtDepositBooking } from '@/lib/yachtDepositBooking'
import { sendCustomerEmail } from '@/lib/email'
import { normalizeBookingFlowLocale } from '@/lib/i18n/bookingFlowLocale'
import { getBaseUrl } from '@/lib/seo'
import {
  createContact,
  createEArchive,
  createSalesInvoice,
  downloadPdf,
  ensureProduct,
  findContactByTaxNumber,
  getContactTaxNumber,
  getDocumentPdfUrl,
  getJob,
  getSalesInvoice,
  hasEInvoiceInbox,
} from './client'
import { isParasutConfigured } from './config'
import { isConnected, loadConnection, vatRateFor } from './connection'
import { ParasutError, isMissingTable } from './errors'
import { deleteIdentity, readIdentity } from './identity'
import { buildInvoiceEmail } from './invoiceEmail'
import { GENERIC_TCKN, maskTckn } from './tckn'
import { netUnitPrice, sameAmount } from './vat'

/**
 * Kart ödemesi → fatura.
 *
 *  1. Banka onayı gelince `scheduleInvoice` ödeme için tek bir kayıt açar (oid benzersizdir).
 *     Müşteri beklemez; işlem yanıt gönderildikten sonra yapılır.
 *  2. Banka imzası ve tutar doğrulanmışsa kayıt sıraya girer, değilse yönetici onayı bekler.
 *  3. Fatura Paraşüt'te TASLAK olarak oluşturulur.
 *  4. Panelde otomatik resmileştirme açıksa (veya yönetici tek fatura için isterse) taslak
 *     e-Arşiv'e gönderilir, hazır olunca PDF'i müşteriye ayrı bir e-postayla iletilir.
 *
 * Fatura tutarı daima karttan çekilen tutardır (kapora); turun toplam fiyatı değildir.
 * Buradaki hiçbir hata ödeme akışını etkilemez.
 */

const TABLE = 'booking_invoices'
const MAX_AUTO_ATTEMPTS = 12
/** Yarıda kalan işlem bu süreden sonra yeniden alınabilir. */
const PROCESSING_MS = 4 * 60_000
/** e-Arşiv hazırlanırken işlemin en fazla bekleyeceği süre; sonrası bir sonraki denemede sorulur. */
const ISSUE_WAIT_MS = 60_000
/** Paraşüt iş sonucunu bu süre saklar; sonrasında gönderimin akıbeti sorulamaz. */
const JOB_RETENTION_MS = 15 * 60_000

export type InvoiceStatus =
  | 'queued'
  | 'processing'
  | 'draft'
  | 'issuing'
  | 'issued'
  | 'needs_review'
  | 'error'
  | 'skipped'

export type InvoiceMailStatus = 'pending' | 'sent' | 'failed' | 'no_address'

export interface InvoiceRow {
  id: string
  booking_id: string | null
  payment_ref: string
  external_key: string
  kind: 'tour' | 'yacht'
  amount: number | string
  currency: string
  vat_rate: number | string | null
  paid_at: string
  recipient_name: string
  tckn_masked: string | null
  description: string
  verified: boolean
  manual_ok: boolean
  status: InvoiceStatus
  error: string | null
  attempts: number
  next_attempt_at: string | null
  parasut_contact_id: string | null
  parasut_invoice_id: string | null
  drafted_at: string | null
  issue_requested: boolean
  issue_started_at: string | null
  parasut_job_id: string | null
  e_document_type: string | null
  e_document_id: string | null
  invoice_no: string | null
  issued_at: string | null
  mail_status: InvoiceMailStatus | null
  mail_seq: number
  created_at: string
}

interface BookingForInvoice {
  id: string
  status: string | null
  source: string | null
  tour_id: string | null
  tour_title: string | null
  date: string | null
  total_price: number | string | null
  paid_now: number | string | null
  currency: string | null
  refund_status: string | null
  customer_first_name: string | null
  customer_last_name: string | null
  customer_email: string | null
  customer_phone: string | null
  ui_locale: string | null
}

async function loadBooking(id: string): Promise<BookingForInvoice | null> {
  // `*`: iade sütunları eski şemada olmayabilir, tek tek istenirse sorgu hata verir.
  const { data, error } = await supabase.from('bookings').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as BookingForInvoice | null) ?? null
}

function chargeOf(b: BookingForInvoice): number {
  const total = Number(b.total_price ?? 0)
  const paidNow = Number(b.paid_now ?? 0)
  return paidNow > 0 ? Math.min(total, paidNow) : total
}

/**
 * Bankadan istenen tutar. Ödeme "ödendi" olarak işaretlenmeden ÖNCE okunmalı: sonrasında
 * `paid_now` turun güncel kapora kuralına göre yeniden yazılabiliyor.
 */
export async function readExpectedCharge(bookingId: string): Promise<number | null> {
  if (!isParasutConfigured()) return null
  try {
    const booking = await loadBooking(bookingId)
    return booking ? chargeOf(booking) : null
  } catch {
    return null
  }
}

export interface PaymentForInvoice {
  oid: string
  params: Record<string, string>
  hashOk: boolean
  /** `readExpectedCharge` sonucu. */
  expected: number | null
}

/** Onaylı banka yanıtından sonra çağrılır; yanıtı geciktirmez, hata fırlatmaz. */
export function scheduleInvoice(payment: PaymentForInvoice): void {
  if (!isParasutConfigured()) return
  after(async () => {
    try {
      const id = await recordPaidInvoice(payment)
      if (id) await processInvoice(id)
    } catch (err) {
      console.error('[parasut] fatura kaydı açılamadı', {
        oid: payment.oid,
        message: err instanceof Error ? err.message : String(err),
      })
    }
  })
}

function parseBankAmount(v: string | undefined): number | null {
  if (!v?.trim()) return null
  const n = Number(v.trim().replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Ödeme için fatura kaydı açar; sıraya girdiyse kaydın kimliğini döner. */
export async function recordPaidInvoice(payment: PaymentForInvoice): Promise<string | null> {
  const booking = await loadBooking(payment.oid)
  if (!booking) return null
  const expected = payment.expected ?? chargeOf(booking)
  const bankAmount = parseBankAmount(payment.params['amount'])
  const amountOk = bankAmount != null && sameAmount(bankAmount, expected)
  const verified = payment.hashOk && amountOk
  const reason = !payment.hashOk
    ? 'Bankanın imzası doğrulanamadı. Ödemeyi banka panelinden kontrol edip onaylayın.'
    : bankAmount == null
      ? 'Banka yanıtında tutar yok. Ödemeyi banka panelinden kontrol edip onaylayın.'
      : `Bankanın bildirdiği tutar (${bankAmount} TL) beklenenden (${expected} TL) farklı.`

  const identity = await readIdentity(booking.id).catch(() => ({ tckn: null, unreadable: false }))
  const kind = isYachtDepositBooking(booking) ? 'yacht' : 'tour'
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      booking_id: booking.id,
      payment_ref: payment.oid,
      kind,
      // İmzalı banka yanıtındaki tutar esastır; imza yoksa bankadan istenen tutar yazılır.
      amount: payment.hashOk && bankAmount != null ? bankAmount : expected,
      currency: booking.currency || 'TRY',
      paid_at: new Date().toISOString(),
      recipient_name: recipientName(booking),
      tckn_masked: identity.tckn ? maskTckn(identity.tckn) : identity.unreadable ? '***********' : null,
      description: lineDescription(booking, kind, expected),
      verified,
      status: verified ? 'queued' : 'needs_review',
      error: verified ? null : reason,
    })
    .select('id')
    .single()
  if (!error) return verified ? String((data as { id: string }).id) : null
  if (isMissingTable(error)) {
    console.warn('[parasut] booking_invoices tablosu yok — docs/supabase-parasut.sql çalıştırılmalı')
    return null
  }
  if (error.code !== '23505') throw new Error(error.message)

  // Aynı ödeme için kayıt var. İlk yanıtın imzası doğrulanamamıştı, bankanın ikinci (sunucudan
  // sunucuya) bildirimi imzalı ve aynı tutardaysa onay beklemeden sıraya alınır.
  if (!payment.hashOk || bankAmount == null) return null
  const { data: upgraded, error: upgradeError } = await supabase
    .from(TABLE)
    .update({ verified: true, status: 'queued', error: null, next_attempt_at: now(), updated_at: now() })
    .eq('payment_ref', payment.oid)
    .eq('status', 'needs_review')
    .eq('verified', false)
    .eq('amount', bankAmount)
    .select('id')
    .maybeSingle()
  if (upgradeError) throw new Error(upgradeError.message)
  return upgraded ? String((upgraded as { id: string }).id) : null
}

export type ProcessOutcome = 'draft' | 'issuing' | 'issued' | 'skipped' | 'needs_review' | 'error' | 'waiting' | 'busy'

type Patch = Partial<Record<keyof InvoiceRow | 'mailed_at', unknown>>

/**
 * Faturayı kaldığı yerden ilerletir: taslak → e-Arşiv → müşteri e-postası. Her adımın sonucu
 * hemen yazılır; yarıda kesilirse sonraki deneme yapılmış adımları tekrarlamaz.
 * Aynı fatura aynı anda iki kez işlenmez.
 */
export async function processInvoice(id: string, options: { waitMs?: number } = {}): Promise<ProcessOutcome> {
  const { data: current, error: readError } = await supabase.from(TABLE).select('*').eq('id', id).maybeSingle()
  if (readError) throw new Error(readError.message)
  const row = current as InvoiceRow | null
  if (!row) return 'busy'
  if (row.status === 'processing' && row.next_attempt_at && new Date(row.next_attempt_at).getTime() > Date.now()) return 'busy'
  const mailWaiting = row.status === 'issued' && row.mail_status === 'pending'
  if (!['queued', 'error', 'processing', 'issuing'].includes(row.status) && !mailWaiting) return 'busy'

  // Hesap bağlanana ve KDV oranı girilene kadar kayıt sırada bekler.
  const { row: connection } = await loadConnection()
  if (!isConnected(connection) || !connection.company_id) return 'waiting'
  const companyId = connection.company_id
  // Yarıda kalan denemede Paraşüt faturayı oluşturmuş olabilir: oran sonradan değişse de aynı kalır.
  const vatRate = row.vat_rate != null ? Number(row.vat_rate) : vatRateFor(connection, row.kind)
  if (vatRate == null) return 'waiting'

  const attempts = row.attempts + 1
  const { data: claimed, error: claimError } = await supabase
    .from(TABLE)
    .update({
      status: 'processing',
      attempts,
      vat_rate: vatRate,
      next_attempt_at: new Date(Date.now() + PROCESSING_MS).toISOString(),
      updated_at: now(),
    })
    .eq('id', id)
    .eq('attempts', row.attempts)
    .eq('status', row.status)
    .select('id')
    .maybeSingle()
  if (claimError) throw new Error(claimError.message)
  if (!claimed) return 'busy'

  const save = async (patch: Patch) => {
    const { error } = await supabase
      .from(TABLE)
      .update({ ...patch, updated_at: now() })
      .eq('id', id)
      .eq('attempts', attempts)
    if (error) throw new Error(error.message)
    Object.assign(row, patch)
  }
  const finish = (status: InvoiceStatus, patch: Patch = {}) => save({ status, error: null, next_attempt_at: null, ...patch })
  const retryAt = () =>
    attempts < MAX_AUTO_ATTEMPTS ? new Date(Date.now() + Math.min(2 ** attempts, 360) * 60_000).toISOString() : null

  try {
    const booking = row.booking_id ? await loadBooking(row.booking_id) : null
    if (!booking) throw new ParasutError('permanent', 'Rezervasyon bulunamadı.')

    if (!row.drafted_at) {
      const block = row.manual_ok ? null : bookingBlock(booking)
      if (block) {
        await finish(block.status, { error: block.reason })
        return block.status
      }
      await createDraft(companyId, row, booking, vatRate, save)
      await save({ drafted_at: now(), issue_requested: row.issue_requested || connection.auto_issue === true })
      await deleteIdentity(booking.id)
    }

    if (!row.e_document_id) {
      // Taslak beklerken iade edilen ödemenin faturası resmileştirilmez; panelde uyarı görünür.
      const block = bookingBlock(booking)
      const blocked = !!block && (block.refund || !row.manual_ok)
      if (!row.issue_requested || (blocked && !row.issue_started_at)) {
        await finish('draft', { issue_requested: false })
        return 'draft'
      }
      const issued = await issue(companyId, row, save, options.waitMs ?? ISSUE_WAIT_MS)
      if (!issued) {
        await finish('issuing', { next_attempt_at: new Date(Date.now() + 30_000).toISOString() })
        return 'issuing'
      }
    }

    if (row.mail_status === 'pending') {
      try {
        await save(await mailInvoice(companyId, row, booking))
      } catch (err) {
        // Fatura kesildi; yalnızca e-posta yeniden denenir.
        const message = errorText(err)
        console.error('[parasut] fatura e-postası gönderilemedi', { id, message })
        const next = retryAt()
        await finish('issued', { error: message, next_attempt_at: next, ...(next ? {} : { mail_status: 'failed' }) })
        return 'issued'
      }
    }
    await finish('issued')
    return 'issued'
  } catch (err) {
    const kind = err instanceof ParasutError ? err.kind : 'temporary'
    const message = errorText(err)
    console.error('[parasut] fatura işlenemedi', { id, kind, message })
    // Bağlantı sorunu faturanın hatası değildir: hesap yeniden bağlanınca sıradan devam eder.
    if (kind === 'auth') {
      await finish('queued', { error: message, next_attempt_at: now() }).catch(logFinishError(id))
      return 'waiting'
    }
    await finish('error', { error: message, next_attempt_at: kind === 'temporary' ? retryAt() : null }).catch(logFinishError(id))
    return 'error'
  }
}

type Save = (patch: Patch) => Promise<void>

async function createDraft(companyId: string, row: InvoiceRow, booking: BookingForInvoice, vatRate: number, save: Save): Promise<void> {
  if (!/^(TRY|TRL|TL)$/i.test(row.currency)) {
    throw new ParasutError('permanent', `Para birimi ${row.currency}: faturayı Paraşüt'te elle kesin.`)
  }
  const contactId = row.parasut_contact_id ?? (await resolveContact(companyId, row, booking))
  if (!row.parasut_contact_id) await save({ parasut_contact_id: contactId })
  const productId = await ensureProduct(
    companyId,
    row.kind === 'yacht'
      ? { code: 'WEB-YAT-KAPORA', name: 'Özel tekne kiralama ön ödemesi', vatRate }
      : { code: 'WEB-TUR-KAPORA', name: 'Tekne turu ön ödemesi', vatRate }
  )
  const amount = Number(row.amount)
  const invoice = await createSalesInvoice(companyId, {
    externalKey: row.external_key,
    contactId,
    productId,
    date: istanbulDate(row.paid_at),
    description: `${row.recipient_name} · Rezervasyon ${shortCode(row.payment_ref)}`.slice(0, 200),
    lineDescription: row.description,
    unitPrice: netUnitPrice(amount, vatRate),
    vatRate,
  })
  await save({ parasut_invoice_id: invoice.id })
  if (invoice.total == null || !sameAmount(invoice.total, amount)) {
    throw new ParasutError(
      'permanent',
      `Paraşüt'teki toplam (${invoice.total ?? 'okunamadı'}) çekilen tutardan (${amount}) farklı. Taslağı Paraşüt'te düzeltin.`
    )
  }
}

/**
 * Taslağı e-Arşiv'e gönderir. Belge oluştuysa true, Paraşüt hâlâ hazırlıyorsa false.
 *
 * Bu isteğin tekrar koruması (idempotans anahtarı) yoktur: yanıtı alınamayan gönderim kendiliğinden
 * yinelenmez, önce belgenin oluşup oluşmadığına bakılır.
 */
async function issue(companyId: string, row: InvoiceRow, save: Save, waitMs: number): Promise<boolean> {
  const invoiceId = row.parasut_invoice_id
  if (!invoiceId) throw new ParasutError('permanent', 'Paraşüt fatura kaydı bulunamadı.')
  const reset: Patch = { issue_started_at: null, parasut_job_id: null }

  const readDocument = async (): Promise<boolean> => {
    const state = await getSalesInvoice(companyId, invoiceId)
    if (!state.document) return false
    await save({
      e_document_type: state.document.type,
      e_document_id: state.document.id,
      invoice_no: state.invoiceNo,
      issued_at: now(),
      mail_status: 'pending',
    })
    return true
  }

  let contactId: string | null
  try {
    const state = await getSalesInvoice(companyId, invoiceId)
    // Yönetici Paraşüt'ten elle resmileştirmiş ya da önceki denemede tamamlanmış olabilir.
    if (state.document) return await readDocument()
    contactId = state.contactId ?? row.parasut_contact_id
  } catch (err) {
    if (!(err instanceof ParasutError) || err.status !== 404) throw err
    await save({ ...reset, parasut_invoice_id: null, drafted_at: null, external_key: randomUUID() })
    throw new ParasutError('permanent', "Taslak Paraşüt'te silinmiş. Yeniden oluşturmak için tekrar deneyin.")
  }

  if (!row.parasut_job_id && row.issue_started_at) {
    if (Date.now() - new Date(row.issue_started_at).getTime() < JOB_RETENTION_MS) return false
    await save(reset)
    throw new ParasutError('permanent', "Gönderimin sonucu öğrenilemedi. Faturayı Paraşüt'ten kontrol edin, resmileşmediyse tekrar deneyin.")
  }

  if (!row.parasut_job_id) {
    const date = istanbulDate(row.paid_at)
    const taxNumber = contactId ? await getContactTaxNumber(companyId, contactId) : ''
    if (!taxNumber) throw new ParasutError('permanent', "Paraşüt'teki müşteri kaydında vergi/T.C. numarası yok.")
    if (taxNumber !== GENERIC_TCKN && (await hasEInvoiceInbox(companyId, taxNumber, date))) {
      throw new ParasutError('permanent', "Müşteri e-Fatura mükellefi. Faturayı Paraşüt'te e-Fatura olarak resmileştirip tekrar deneyin.")
    }
    await save({ issue_started_at: now() })
    try {
      const jobId = await createEArchive(companyId, { invoiceId, siteUrl: getBaseUrl(), paymentDate: date })
      await save({ parasut_job_id: jobId })
    } catch (err) {
      const rejected = err instanceof ParasutError && err.status != null && err.status < 500
      if (!rejected) return false
      await save(reset)
      throw err
    }
  }

  const deadline = Date.now() + waitMs
  for (;;) {
    const job = await getJob(companyId, row.parasut_job_id as string)
    if (job.status === 'error') {
      await save(reset)
      throw new ParasutError('permanent', `e-Arşiv oluşturulamadı: ${job.message || 'Paraşüt sebep bildirmedi.'}`)
    }
    if (job.status !== 'running') {
      if (await readDocument()) return true
      if (job.status === 'expired') {
        await save(reset)
        throw new ParasutError('permanent', "Gönderimin sonucu öğrenilemedi. Faturayı Paraşüt'ten kontrol edin, resmileşmediyse tekrar deneyin.")
      }
    }
    if (Date.now() + 2500 > deadline) return false
    await sleep(2500)
  }
}

/** Resmi faturanın PDF'ini müşteriye gönderir; kayda yazılacak sonucu döner. */
async function mailInvoice(companyId: string, row: InvoiceRow, booking: BookingForInvoice): Promise<Patch> {
  const to = booking.customer_email?.trim()
  if (!to) return { mail_status: 'no_address' }
  const document = { type: row.e_document_type ?? 'e_archives', id: row.e_document_id as string }
  let url = await getDocumentPdfUrl(companyId, document)
  for (let i = 0; !url && i < 4; i += 1) {
    await sleep(3000)
    url = await getDocumentPdfUrl(companyId, document)
  }
  if (!url) throw new ParasutError('temporary', "Fatura PDF'i Paraşüt'te henüz hazır değil.")
  const pdf = await downloadPdf(url)
  const date = istanbulDate(row.paid_at)
  const { subject, html, text } = buildInvoiceEmail({
    locale: normalizeBookingFlowLocale(booking.ui_locale),
    firstName: booking.customer_first_name?.trim() || row.recipient_name,
    tourTitle: booking.tour_title?.trim() || 'Poseidon',
    invoiceNo: row.invoice_no,
    date,
    amount: Number(row.amount),
    currency: 'TRY',
    bookingCode: shortCode(booking.id),
  })
  const safeNo = (row.invoice_no ?? booking.id.slice(0, 8)).replace(/[^A-Za-z0-9-]/g, '')
  const sent = await sendCustomerEmail({
    to,
    subject,
    html,
    text,
    attachments: [{ filename: `fatura-${safeNo}.pdf`, content: pdf }],
    idempotencyKey: `fatura-${row.id}-${row.mail_seq}`,
    logContext: `fatura ${row.id}`,
  })
  if (!sent.ok) throw new ParasutError('temporary', `Fatura e-postası gönderilemedi: ${sent.error}`)
  return { mail_status: 'sent', mailed_at: now() }
}

/** Günü gelen kayıtları sırayla işler. Paraşüt 10 saniyede 10 istek kabul ettiği için araya boşluk koyar. */
export async function processDueInvoices(limit: number, options: { waitMs?: number } = {}): Promise<Record<string, number>> {
  const counts: Record<string, number> = {}
  if (!isParasutConfigured()) return counts
  const { row } = await loadConnection()
  if (!isConnected(row)) return counts
  const { data, error } = await supabase
    .from(TABLE)
    .select('id')
    .in('status', ['queued', 'error', 'processing', 'issuing', 'issued'])
    .lte('next_attempt_at', now())
    .order('created_at', { ascending: true })
    .limit(limit)
  if (error) {
    if (isMissingTable(error)) return counts
    throw new Error(error.message)
  }
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id)
  for (const [i, id] of ids.entries()) {
    if (i > 0) await sleep(4000)
    const outcome = await processInvoice(id, options)
    counts[outcome] = (counts[outcome] ?? 0) + 1
  }
  return counts
}

/** Panelde düğmeye basan yöneticiyi uzun bekletmemek için; kalanı liste yenilenirken tamamlanır. */
const PANEL_WAIT_MS = 20_000

/** Yönetici: hatalı kaydı yeniden dener. */
export async function retryInvoice(id: string): Promise<ProcessOutcome> {
  const { error } = await supabase
    .from(TABLE)
    .update({ next_attempt_at: now(), updated_at: now() })
    .eq('id', id)
    .in('status', ['error', 'queued', 'issuing'])
  if (error) throw new Error(error.message)
  return processInvoice(id, { waitMs: PANEL_WAIT_MS })
}

/** Yönetici: ödemeyi bankadan kontrol etti, fatura kesilsin. */
export async function approveInvoice(id: string): Promise<ProcessOutcome> {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ manual_ok: true, status: 'queued', error: null, next_attempt_at: now(), updated_at: now() })
    .eq('id', id)
    .in('status', ['needs_review', 'skipped'])
    .select('id')
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ? processInvoice(id, { waitMs: PANEL_WAIT_MS }) : 'busy'
}

/** Yönetici: taslağı resmileştir ve müşteriye gönder. */
export async function issueInvoice(id: string): Promise<ProcessOutcome> {
  const { data: current, error: readError } = await supabase.from(TABLE).select('*').eq('id', id).maybeSingle()
  if (readError) throw new Error(readError.message)
  const row = current as InvoiceRow | null
  const booking = row?.booking_id ? await loadBooking(row.booking_id) : null
  if (!row || !booking || row.status !== 'draft') return 'busy'
  if (bookingBlock(booking)?.refund) {
    throw new ParasutError('permanent', 'Bu ödemenin iadesi var. Faturayı mali müşavirinize danışarak Paraşüt\'te düzenleyin.')
  }
  const { data, error } = await supabase
    .from(TABLE)
    .update({ issue_requested: true, manual_ok: true, status: 'queued', error: null, next_attempt_at: now(), updated_at: now() })
    .eq('id', id)
    .eq('status', 'draft')
    .select('id')
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ? processInvoice(id, { waitMs: PANEL_WAIT_MS }) : 'busy'
}

/** Yönetici: kesilmiş faturanın e-postasını (yeniden) gönderir. */
export async function resendInvoiceMail(id: string): Promise<InvoiceMailStatus | 'busy'> {
  const { data: current, error: readError } = await supabase.from(TABLE).select('mail_seq').eq('id', id).maybeSingle()
  if (readError) throw new Error(readError.message)
  const seq = Number((current as { mail_seq?: number } | null)?.mail_seq ?? 0)
  const { data, error } = await supabase
    .from(TABLE)
    .update({ mail_status: 'pending', mail_seq: seq + 1, error: null, next_attempt_at: now(), updated_at: now() })
    .eq('id', id)
    .eq('status', 'issued')
    .eq('mail_seq', seq)
    .select('id')
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return 'busy'
  await processInvoice(id)
  const { data: result } = await supabase.from(TABLE).select('mail_status').eq('id', id).maybeSingle()
  return ((result as { mail_status?: InvoiceMailStatus } | null)?.mail_status ?? 'pending') as InvoiceMailStatus
}

/** Yönetici: resmi faturanın kısa süreli PDF adresi. */
export async function invoicePdfUrl(id: string): Promise<string | null> {
  const { data, error } = await supabase.from(TABLE).select('e_document_type, e_document_id').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  const row = data as { e_document_type: string | null; e_document_id: string | null } | null
  const { row: connection } = await loadConnection()
  if (!row?.e_document_id || !connection?.company_id) return null
  return getDocumentPdfUrl(connection.company_id, { type: row.e_document_type ?? 'e_archives', id: row.e_document_id })
}

/** Yönetici: bu ödeme için fatura kesilmeyecek. */
export async function skipInvoice(id: string): Promise<void> {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ status: 'skipped', error: 'Yönetici fatura kesilmeyecek olarak işaretledi.', next_attempt_at: null, updated_at: now() })
    .eq('id', id)
    .in('status', ['needs_review', 'error', 'queued'])
    .is('e_document_id', null)
    .is('issue_started_at', null)
    .select('booking_id')
    .maybeSingle()
  if (error) throw new Error(error.message)
  const bookingId = (data as { booking_id?: string | null } | null)?.booking_id
  if (bookingId) await deleteIdentity(bookingId)
}

export interface InvoiceListItem {
  id: string
  bookingId: string | null
  createdAt: string
  recipient: string
  tckn: string | null
  kind: 'tour' | 'yacht'
  description: string
  amount: number
  vatRate: number | null
  status: InvoiceStatus
  message: string | null
  invoiceNo: string | null
  /** Taslak elle resmileştirilebilir. */
  canIssue: boolean
  /** Taslak var ama resmileşmedi; "kesilmesin" denirse Paraşüt'ten de silinmeli. */
  hasDraft: boolean
  mailStatus: InvoiceMailStatus | null
}

export async function listInvoices(limit = 200): Promise<{ items: InvoiceListItem[]; tableMissing: boolean }> {
  const { data, error } = await supabase.from(TABLE).select('*').order('created_at', { ascending: false }).limit(limit)
  if (error) {
    if (isMissingTable(error)) return { items: [], tableMissing: true }
    throw new Error(error.message)
  }
  const rows = (data ?? []) as InvoiceRow[]
  // Taslağı olan ama sonradan iade/iptal edilen rezervasyonlar panelde uyarı olarak görünür.
  const draftIds = rows.filter((r) => r.parasut_invoice_id && r.booking_id).map((r) => r.booking_id as string)
  const bookings = new Map<string, BookingForInvoice>()
  if (draftIds.length) {
    const { data: list, error: bookingError } = await supabase.from('bookings').select('*').in('id', draftIds)
    if (bookingError) throw new Error(bookingError.message)
    for (const b of (list ?? []) as BookingForInvoice[]) bookings.set(b.id, b)
  }
  return {
    tableMissing: false,
    items: rows.map((r) => {
      const booking = r.booking_id ? bookings.get(r.booking_id) : undefined
      const block = booking ? bookingBlock(booking) : null
      const reversed = block && r.status !== 'skipped' && (block.refund || !r.manual_ok) ? block : null
      const official = !!r.e_document_id
      return {
        id: r.id,
        bookingId: r.booking_id,
        createdAt: r.paid_at || r.created_at,
        recipient: r.recipient_name,
        tckn: r.tckn_masked,
        kind: r.kind,
        description: r.description,
        amount: Number(r.amount),
        vatRate: r.vat_rate == null ? null : Number(r.vat_rate),
        status: r.status,
        message: reversed
          ? official
            ? `${reversed.reason} Resmi fatura için yapılacak işlemi mali müşavirinize sorun.`
            : `${reversed.reason} Paraşüt'teki taslağı kontrol edin.`
          : r.error,
        invoiceNo: r.invoice_no,
        canIssue: r.status === 'draft' && !reversed?.refund,
        hasDraft: !!r.parasut_invoice_id && !official,
        mailStatus: r.mail_status,
      }
    }),
  }
}

// ─── Yardımcılar ───────────────────────────────────────────────────────────────

/**
 * Ödemesi geri dönen veya iptal edilen rezervasyona kendiliğinden fatura kesilmez.
 * `refund`: para (kısmen de olsa) iade edildi ya da edilecek.
 */
function bookingBlock(
  b: BookingForInvoice
): { status: 'skipped' | 'needs_review'; reason: string; refund: boolean } | null {
  const refund = (b.refund_status ?? '').trim().toLowerCase()
  const status = (b.status ?? '').trim().toLowerCase()
  if (refund === 'refunded' || status === 'refunded') return { status: 'skipped', reason: 'Ödeme iade edildi.', refund: true }
  if (refund === 'refund_pending') return { status: 'needs_review', reason: 'Ödemenin iadesi bekliyor.', refund: true }
  if (refund === 'partial_refunded') return { status: 'needs_review', reason: 'Ödemenin bir kısmı iade edildi.', refund: true }
  if (status === 'cancelled') return { status: 'needs_review', reason: 'Rezervasyon iptal edildi, ödeme iade edilmedi.', refund: false }
  if (status !== 'paid' && status !== 'confirmed') {
    return { status: 'needs_review', reason: 'Banka ödemeyi onayladı ama rezervasyon ödenmiş görünmüyor.', refund: false }
  }
  return null
}

async function resolveContact(companyId: string, row: InvoiceRow, booking: BookingForInvoice): Promise<string> {
  let taxNumber = GENERIC_TCKN
  if (row.tckn_masked) {
    const identity = await readIdentity(booking.id)
    // Müşteri numarasını verdiyse faturası sessizce genel numarayla kesilmez.
    if (!identity.tckn) {
      throw new ParasutError('permanent', 'Müşterinin T.C. kimlik numarası okunamadı. Numarayı müşteriden isteyip faturayı Paraşüt\'te kesin.')
    }
    taxNumber = identity.tckn
    const existing = await findContactByTaxNumber(companyId, taxNumber, row.recipient_name)
    if (existing) return existing
  }
  return createContact(companyId, {
    name: row.recipient_name,
    taxNumber,
    email: booking.customer_email?.trim() || null,
    phone: booking.customer_phone?.trim() || null,
  })
}

function recipientName(b: BookingForInvoice): string {
  const name = [b.customer_first_name, b.customer_last_name].map((s) => (s ?? '').trim()).filter(Boolean).join(' ')
  return (name || 'Misafir').slice(0, 160)
}

function lineDescription(b: BookingForInvoice, kind: 'tour' | 'yacht', charged: number): string {
  const full = kind === 'tour' && sameAmount(charged, Number(b.total_price ?? 0))
  const day = (b.date ?? '').slice(0, 10).split('-').reverse().join('.')
  return [(b.tour_title ?? '').trim(), day, full ? 'tur bedeli' : 'ön ödeme (kapora)', `rezervasyon ${shortCode(b.id)}`]
    .filter(Boolean)
    .join(' · ')
    .slice(0, 250)
}

function shortCode(id: string): string {
  return `#${id.slice(0, 8).toUpperCase()}`
}

function istanbulDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' })
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function errorText(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, 500)
}

function now(): string {
  return new Date().toISOString()
}

function logFinishError(id: string) {
  return (err: unknown) => console.error('[parasut] sonuç yazılamadı', { id, message: err instanceof Error ? err.message : String(err) })
}
