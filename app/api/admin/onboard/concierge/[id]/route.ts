/** POST /api/admin/onboard/concierge/<id> { action: 'accept' | 'start' | 'done' | 'cancel' } */
import { NextResponse } from 'next/server'
import { applyStaffAction, STAFF_ACTIONS, type StaffConciergeAction } from '@/lib/onboard/concierge'
import { NO_STORE, onboardErrorResponse, readJson, requireAdmin } from '@/lib/onboard/adminHttp'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdmin(request)
  if (actor instanceof NextResponse) return actor
  const { id } = await params
  const body = await readJson(request)
  const action = body?.action as StaffConciergeAction
  if (!STAFF_ACTIONS.includes(action)) return NextResponse.json({ error: 'Geçersiz işlem.' }, { status: 400 })
  try {
    const result = await applyStaffAction(id, action, actor.name ?? 'Yönetici')
    if (!result.ok) return NextResponse.json({ error: result.error, request: result.request ?? null }, { status: result.status, headers: NO_STORE })
    return NextResponse.json({ request: result.request }, { headers: NO_STORE })
  } catch (e) {
    return onboardErrorResponse(e, 'admin/onboard/concierge:action')
  }
}
