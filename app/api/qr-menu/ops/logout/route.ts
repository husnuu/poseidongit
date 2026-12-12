import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { QR_OPS_COOKIE, qrOpsCookieOptions } from '@/lib/qrMenu/opsSession'

export const dynamic = 'force-dynamic'

export async function POST() {
  const jar = await cookies()
  jar.set(QR_OPS_COOKIE, '', qrOpsCookieOptions(0))
  return NextResponse.json({ ok: true })
}
