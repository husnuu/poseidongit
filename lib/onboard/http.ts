import { NextResponse } from 'next/server'
import { QrSetupError } from '@/lib/qrMenu/db'
import { OnboardSetupError } from './db'

export { NO_STORE, readJson } from '@/lib/qrMenu/http'

export function onboardErrorResponse(e: unknown, context: string): NextResponse {
  if (e instanceof OnboardSetupError || e instanceof QrSetupError) {
    return NextResponse.json({ error: e.message, setupRequired: true }, { status: 503 })
  }
  console.error(`[${context}]`, e)
  return NextResponse.json({ error: 'Sunucu hatası. Lütfen tekrar deneyin.' }, { status: 500 })
}

export const CLIENT_KEY = /^[A-Za-z0-9_-]{16,64}$/
