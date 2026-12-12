import { NextResponse } from 'next/server'
import { getQrOpsFromRequest } from '@/lib/qrMenu/opsSession'
import { stationsForRole } from '@/lib/qrMenu/config'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const me = await getQrOpsFromRequest(request)
  if (!me) return NextResponse.json({ error: 'Giriş gerekli.' }, { status: 401 })
  return NextResponse.json({ role: me.role, name: me.name, stations: stationsForRole(me.role) })
}
