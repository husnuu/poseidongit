import { parasutConfig } from './config'
import { getAccessToken } from './connection'
import { ParasutError } from './errors'

const TIMEOUT_MS = 20_000

export interface JsonApiResource {
  id: string
  type: string
  attributes?: Record<string, unknown>
  relationships?: Record<string, { data?: { id: string; type: string } | null } | undefined>
}

interface JsonApiBody {
  data?: JsonApiResource | JsonApiResource[] | null
  included?: JsonApiResource[]
  errors?: unknown
  error?: unknown
}

/** Paraşüt API isteği. 401'de anahtarı bir kez yenileyip isteği bir kez tekrarlar. */
async function request(method: 'GET' | 'POST', path: string, body?: unknown): Promise<JsonApiBody> {
  const config = parasutConfig()
  if (!config) throw new ParasutError('permanent', 'Paraşüt anahtarları tanımlı değil.')
  const send = (token: string) =>
    fetch(`${config.apiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/vnd.api+json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    }).catch(() => {
      throw new ParasutError('temporary', 'Paraşüt sunucusuna ulaşılamadı.')
    })

  const token = await getAccessToken()
  let res = await send(token)
  if (res.status === 401) res = await send(await getAccessToken(token))

  const json = (await res.json().catch(() => null)) as JsonApiBody | null
  if (res.ok) return json ?? {}
  throw toError(res.status, json)
}

function toError(status: number, json: JsonApiBody | null): ParasutError {
  const list = Array.isArray(json?.errors) ? json.errors : json?.errors ? [json.errors] : []
  let existingInvoiceId: string | null = null
  const texts = list.map((e) => {
    if (typeof e === 'string') return e
    const o = (e ?? {}) as { title?: string; detail?: string; meta?: { sales_invoice_id?: string | number } }
    if (o.meta?.sales_invoice_id != null) existingInvoiceId = String(o.meta.sales_invoice_id)
    return o.detail || o.title || ''
  })
  if (typeof json?.error === 'string') texts.push(json.error)
  const detail = texts.filter(Boolean).join(' · ').slice(0, 400)
  if (status === 401) return new ParasutError('auth', detail || 'Paraşüt bu hesapla erişime izin vermedi.', status)
  if (status === 429) return new ParasutError('temporary', 'Paraşüt istek sınırı doldu.', status)
  if (status >= 500) return new ParasutError('temporary', `Paraşüt geçici hata verdi (${status}).`, status)
  return new ParasutError('permanent', detail || `Paraşüt isteği reddetti (${status}).`, status, existingInvoiceId)
}

function one(body: JsonApiBody): JsonApiResource {
  const data = Array.isArray(body.data) ? body.data[0] : body.data
  if (!data?.id) throw new ParasutError('temporary', 'Paraşüt beklenmeyen bir yanıt verdi.')
  return data
}

function many(body: JsonApiBody): JsonApiResource[] {
  return Array.isArray(body.data) ? body.data : body.data ? [body.data] : []
}

const q = encodeURIComponent

export async function listCompanies(): Promise<{ id: string; name: string }[]> {
  const body = await request('GET', '/me?include=companies')
  return (body.included ?? [])
    .filter((r) => r.type === 'companies')
    .map((r) => ({ id: String(r.id), name: String(r.attributes?.name ?? '').trim() || `Firma ${r.id}` }))
}

/** Aynı T.C. kimlik no ve ad ile kayıtlı müşteri varsa onu kullanır. */
export async function findContactByTaxNumber(companyId: string, taxNumber: string, name: string): Promise<string | null> {
  const body = await request('GET', `/${q(companyId)}/contacts?filter[tax_number]=${q(taxNumber)}`)
  const wanted = name.toLocaleLowerCase('tr-TR')
  const hit = many(body).find(
    (c) =>
      c.attributes?.tax_number === taxNumber &&
      String(c.attributes?.name ?? '').trim().toLocaleLowerCase('tr-TR') === wanted
  )
  return hit ? String(hit.id) : null
}

export async function createContact(
  companyId: string,
  input: { name: string; taxNumber: string; email: string | null; phone: string | null }
): Promise<string> {
  const body = await request('POST', `/${q(companyId)}/contacts`, {
    data: {
      type: 'contacts',
      attributes: {
        name: input.name,
        account_type: 'customer',
        contact_type: 'person',
        tax_number: input.taxNumber,
        ...(input.email ? { email: input.email } : {}),
        ...(input.phone ? { phone: input.phone } : {}),
      },
    },
  })
  return String(one(body).id)
}

export async function ensureProduct(
  companyId: string,
  input: { code: string; name: string; vatRate: number }
): Promise<string> {
  const found = many(await request('GET', `/${q(companyId)}/products?filter[code]=${q(input.code)}`)).find(
    (p) => p.attributes?.code === input.code
  )
  if (found) return String(found.id)
  const body = await request('POST', `/${q(companyId)}/products`, {
    data: {
      type: 'products',
      attributes: { name: input.name, code: input.code, vat_rate: input.vatRate, currency: 'TRL' },
    },
  })
  return String(one(body).id)
}

export interface InvoiceResult {
  id: string
  /** KDV dahil genel toplam. */
  total: number | null
}

function invoiceResult(body: JsonApiBody): InvoiceResult {
  const r = one(body)
  const total = Number(r.attributes?.net_total)
  return { id: String(r.id), total: r.attributes?.net_total != null && Number.isFinite(total) ? total : null }
}

/**
 * Satış faturası (taslak; resmileştirilmez). `externalKey` sayesinde aynı istek tekrarlansa da
 * Paraşüt ikinci bir fatura açmaz; mevcut fatura döner.
 */
export async function createSalesInvoice(
  companyId: string,
  input: {
    externalKey: string
    contactId: string
    productId: string
    date: string
    description: string
    lineDescription: string
    unitPrice: number
    vatRate: number
  }
): Promise<InvoiceResult> {
  try {
    return invoiceResult(
      await request('POST', `/${q(companyId)}/sales_invoices`, {
        data: {
          type: 'sales_invoices',
          attributes: {
            item_type: 'invoice',
            issue_date: input.date,
            due_date: input.date,
            currency: 'TRL',
            description: input.description,
          },
          relationships: {
            contact: { data: { type: 'contacts', id: input.contactId } },
            details: {
              data: [
                {
                  type: 'sales_invoice_details',
                  attributes: {
                    quantity: 1,
                    unit_price: input.unitPrice,
                    vat_rate: input.vatRate,
                    description: input.lineDescription,
                  },
                  relationships: { product: { data: { type: 'products', id: input.productId } } },
                },
              ],
            },
            external_reference_key: {
              data: { type: 'external_reference_keys', attributes: { key: input.externalKey } },
            },
          },
        },
      })
    )
  } catch (err) {
    if (err instanceof ParasutError && err.existingInvoiceId) {
      return invoiceResult(await request('GET', `/${q(companyId)}/sales_invoices/${q(err.existingInvoiceId)}`))
    }
    throw err
  }
}

// ─── Resmileştirme (e-Arşiv) ───────────────────────────────────────────────────

export interface SalesInvoiceState {
  invoiceNo: string | null
  contactId: string | null
  /** Resmi belge varsa türü (e_archives | e_invoices) ve kimliği. */
  document: { type: string; id: string } | null
}

export async function getSalesInvoice(companyId: string, id: string): Promise<SalesInvoiceState> {
  const r = one(await request('GET', `/${q(companyId)}/sales_invoices/${q(id)}?include=active_e_document,contact`))
  const doc = r.relationships?.active_e_document?.data
  const contact = r.relationships?.contact?.data
  return {
    invoiceNo: String(r.attributes?.invoice_no ?? '').trim() || null,
    contactId: contact?.id ? String(contact.id) : null,
    document: doc?.id ? { type: doc.type, id: String(doc.id) } : null,
  }
}

export async function getContactTaxNumber(companyId: string, id: string): Promise<string> {
  const r = one(await request('GET', `/${q(companyId)}/contacts/${q(id)}`))
  return String(r.attributes?.tax_number ?? '').trim()
}

/** Alıcı e-Fatura mükellefi mi? Öyleyse e-Arşiv kesilemez. */
export async function hasEInvoiceInbox(companyId: string, taxNumber: string, date: string): Promise<boolean> {
  const body = await request('GET', `/${q(companyId)}/e_invoice_inbox_checks?tax_number=${q(taxNumber)}&issue_date=${q(date)}`)
  return many(body).length > 0
}

/** e-Arşiv isteği. Belge hemen oluşmaz; dönen iş kimliğiyle sonucu sorulur. */
export async function createEArchive(
  companyId: string,
  input: { invoiceId: string; siteUrl: string; paymentDate: string }
): Promise<string> {
  const body = await request('POST', `/${q(companyId)}/e_archives`, {
    data: {
      type: 'e_archives',
      attributes: {
        internet_sale: {
          url: input.siteUrl,
          payment_type: 'KREDIKARTI/BANKAKARTI',
          payment_platform: 'İş Bankası Sanal POS',
          payment_date: input.paymentDate,
        },
      },
      relationships: { sales_invoice: { data: { type: 'sales_invoices', id: input.invoiceId } } },
    },
  })
  return String(one(body).id)
}

export async function getJob(
  companyId: string,
  jobId: string
): Promise<{ status: 'running' | 'done' | 'error' | 'expired'; message: string }> {
  try {
    const r = one(await request('GET', `/${q(companyId)}/trackable_jobs/${q(jobId)}`))
    const status = r.attributes?.status
    const errors = Array.isArray(r.attributes?.errors) ? r.attributes.errors.map(String).join(' · ') : ''
    return { status: status === 'done' || status === 'error' ? status : 'running', message: errors.slice(0, 400) }
  } catch (err) {
    // Paraşüt iş sonucunu 15 dakika saklar.
    if (err instanceof ParasutError && err.status === 404) return { status: 'expired', message: '' }
    throw err
  }
}

/** Resmi belgenin kısa süreli PDF adresi; PDF henüz üretilmediyse null. */
export async function getDocumentPdfUrl(companyId: string, document: { type: string; id: string }): Promise<string | null> {
  const kind = document.type === 'e_invoices' ? 'e_invoices' : 'e_archives'
  try {
    const url = one(await request('GET', `/${q(companyId)}/${kind}/${q(document.id)}/pdf`)).attributes?.url
    return typeof url === 'string' && /^https?:\/\//.test(url) ? url : null
  } catch (err) {
    if (err instanceof ParasutError && err.status === 404) return null
    throw err
  }
}

const MAX_PDF_BYTES = 10 * 1024 * 1024

export async function downloadPdf(url: string): Promise<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' }).catch(() => null)
  if (!res?.ok) throw new ParasutError('temporary', 'Fatura PDF’i indirilemedi.')
  const file = Buffer.from(await res.arrayBuffer())
  if (file.length > MAX_PDF_BYTES || file.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new ParasutError('temporary', 'İndirilen fatura geçerli bir PDF değil.')
  }
  return file
}
