import { NextResponse } from 'next/server'
import { getCheckinFromRequest } from '@/lib/staff/checkinSession'
import { todayStrIstanbul } from '@/lib/istanbulTime'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const who = await getCheckinFromRequest(request)
  if (!who) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  return NextResponse.json({ name: who.name, isAdmin: who.isAdmin, today: todayStrIstanbul() })
}
