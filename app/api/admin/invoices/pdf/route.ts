import { NextResponse } from 'next/server'
import { authorizeAdmin } from '@/lib/adminAuthServer'
import { invoicePdfUrl } from '@/lib/parasut/invoices'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const plain = (text: string, status: number) =>
  new NextResponse(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

/** GET /api/admin/invoices/pdf?id=… — resmi faturanın PDF'i (Paraşüt'ün kısa süreli adresine yönlendirir). */
export async function GET(request: Request) {
  if (!(await authorizeAdmin(request))) return plain('Yetkiniz yok.', 401)
  const id = new URL(request.url).searchParams.get('id') ?? ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) return plain('Fatura bulunamadı.', 400)
  try {
    const url = await invoicePdfUrl(id)
    if (!url) return plain('Fatura PDF’i henüz hazır değil.', 404)
    const res = NextResponse.redirect(url, 302)
    res.headers.set('Cache-Control', 'no-store')
    return res
  } catch (err) {
    console.error('[admin/invoices/pdf]', { id, message: err instanceof Error ? err.message : String(err) })
    return plain('Fatura PDF’i alınamadı.', 502)
  }
}
