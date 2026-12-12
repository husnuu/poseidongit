/**
 * POST /api/onboard/ops/concierge/<id> { action: 'accept' | 'start' | 'done' | 'cancel' }
 * Servis personeli / yönetici. İşlemi yapanın adı talebe yazılır.
 */
import { NextResponse } from 'next/server'
import { getQrOpsFromRequest } from '@/lib/qrMenu/opsSession'
import { applyStaffAction, STAFF_ACTIONS, type StaffConciergeAction } from '@/lib/onboard/concierge'
import { NO_STORE, onboardErrorResponse, readJson } from '@/lib/onboard/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getQrOpsFromRequest(request)
  if (!me) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 })
  if (me.role !== 'service' && me.role !== 'manager') return NextResponse.json({ error: 'Bu işlem için yetkiniz yok.' }, { status: 403 })
  const { id } = await params
  const body = await readJson(request)
  const action = body?.action as StaffConciergeAction
  if (!STAFF_ACTIONS.includes(action)) return NextResponse.json({ error: 'Geçersiz işlem.' }, { status: 400 })
  try {
    const result = await applyStaffAction(id, action, me.name)
    if (!result.ok) return NextResponse.json({ error: result.error, request: result.request ?? null }, { status: result.status, headers: NO_STORE })
    return NextResponse.json({ request: result.request }, { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'onboard/ops/concierge:action')
  }
}
