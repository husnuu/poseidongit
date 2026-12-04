import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { CHECKIN_SESSION_COOKIE, checkinSessionCookieOptions } from '@/lib/staff/checkinSession'

export const dynamic = 'force-dynamic'

export async function POST() {
  const jar = await cookies()
  jar.set(CHECKIN_SESSION_COOKIE, '', checkinSessionCookieOptions(0))
  return NextResponse.json({ ok: true })
}
