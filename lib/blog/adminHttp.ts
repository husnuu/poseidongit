import { NextResponse } from 'next/server'
import { BlogInputError } from './admin'
import { BlogConflictError, BlogSetupError } from './db'

export { requireAdmin } from '@/lib/onboard/adminHttp'
export { NO_STORE, readJson } from '@/lib/qrMenu/http'
export { actorName } from '@/lib/reviews/adminHttp'

export function blogErrorResponse(e: unknown, context: string): NextResponse {
  if (e instanceof BlogInputError) return NextResponse.json({ error: e.message }, { status: e.status })
  if (e instanceof BlogConflictError) return NextResponse.json({ error: e.message }, { status: 409 })
  if (e instanceof BlogSetupError) return NextResponse.json({ error: e.message, setupRequired: true }, { status: 503 })
  console.error(`[${context}]`, e)
  return NextResponse.json({ error: 'Sunucu hatası. Lütfen tekrar deneyin.' }, { status: 500 })
}
