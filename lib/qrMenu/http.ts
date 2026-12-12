import { NextResponse } from 'next/server'
import { QrSetupError } from './db'
import { QrOrderError } from './orders'

const STATUS: Record<QrOrderError['code'], number> = {
  location_not_found: 404,
  not_found: 404,
  ordering_closed: 409,
  sold_out: 409,
  conflict: 409,
  expired: 410,
  invalid_cart: 400,
  too_large: 400,
  forbidden: 403,
}

/** QR menü uçlarının ortak hata yanıtı. */
export function qrErrorResponse(e: unknown, context: string): NextResponse {
  if (e instanceof QrOrderError) {
    return NextResponse.json({ error: e.message, code: e.code, ...e.extra }, { status: STATUS[e.code] })
  }
  if (e instanceof QrSetupError) {
    return NextResponse.json({ error: e.message, setupRequired: true }, { status: 503 })
  }
  console.error(`[${context}]`, e)
  return NextResponse.json({ error: 'Sunucu hatası. Lütfen tekrar deneyin.' }, { status: 500 })
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json()
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' }
