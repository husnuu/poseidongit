import { NextResponse } from 'next/server'
import { qrAdminActor } from '@/lib/qrMenu/adminAuth'
import type { QrActor } from '@/lib/qrMenu/types'

export { NO_STORE, readJson } from '@/lib/qrMenu/http'
export { onboardErrorResponse } from './http'

/** Yalnızca yönetim paneli hesapları. */
export async function requireAdmin(request: Request): Promise<QrActor | NextResponse> {
  const actor = await qrAdminActor(request)
  return actor ?? NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
}

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

export function isDay(v: unknown): v is string {
  if (typeof v !== 'string' || !DAY_RE.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}
