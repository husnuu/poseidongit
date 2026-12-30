import { NextResponse } from 'next/server'
import { ReviewsSetupError } from './db'

export { requireAdmin } from '@/lib/onboard/adminHttp'
export { NO_STORE, readJson } from '@/lib/qrMenu/http'

export function actorName(actor: { name?: string | null; id?: string | null }): string {
  return (actor.name || actor.id || 'admin').slice(0, 80)
}

export function reviewsErrorResponse(e: unknown, context: string): NextResponse {
  if (e instanceof ReviewsSetupError) return NextResponse.json({ error: e.message, setupRequired: true }, { status: 503 })
  console.error(`[${context}]`, e)
  return NextResponse.json({ error: 'Sunucu hatası. Lütfen tekrar deneyin.' }, { status: 500 })
}
