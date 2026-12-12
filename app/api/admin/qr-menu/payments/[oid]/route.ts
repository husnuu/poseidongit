/** POST /api/admin/qr-menu/payments/:oid { method: 'bank'|'manual' } — mükerrer çekimin iadesi. */
import { NextResponse } from 'next/server'
import { qrAdminActor } from '@/lib/qrMenu/adminAuth'
import { refundDuplicateAttempt } from '@/lib/qrMenu/payment'
import { NO_STORE, qrErrorResponse, readJson } from '@/lib/qrMenu/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: Request, { params }: { params: Promise<{ oid: string }> }) {
  const actor = await qrAdminActor(request)
  if (!actor) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const { oid } = await params
  const body = await readJson(request)
  const method = body?.method === 'bank' ? 'bank' : body?.method === 'manual' ? 'manual' : null
  if (!method) return NextResponse.json({ error: 'İade yöntemi seçin.' }, { status: 400 })
  try {
    const result = await refundDuplicateAttempt(decodeURIComponent(oid), method, actor)
    return NextResponse.json(result, { status: result.ok ? 200 : 502, headers: NO_STORE })
  } catch (e) {
    return qrErrorResponse(e, 'admin/qr-menu/payments')
  }
}
