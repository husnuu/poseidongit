import { NextRequest, NextResponse } from 'next/server'
import { authorizeAdmin } from '@/lib/adminAuthServer'
import { listCompanies } from '@/lib/parasut/client'
import { completeConnect, saveConnection } from '@/lib/parasut/connection'
import { PARASUT_STATE_COOKIE } from '@/lib/parasut/stateCookie'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * GET /api/parasut/callback — Paraşüt girişinden dönüş.
 * Bu adres Paraşüt başvurusunda kayıtlıdır; değiştirilirse bağlantı kurulamaz.
 */
export async function GET(request: NextRequest) {
  const back = (result: string) => {
    const res = NextResponse.redirect(new URL(`/admin/faturalar?parasut=${result}`, request.url), 303)
    res.cookies.set(PARASUT_STATE_COOKIE, '', { path: '/api/parasut', maxAge: 0 })
    res.headers.set('Referrer-Policy', 'no-referrer')
    return res
  }
  if (!(await authorizeAdmin(request))) return back('oturum')

  const code = request.nextUrl.searchParams.get('code') ?? ''
  const state = request.nextUrl.searchParams.get('state') ?? ''
  const cookieState = request.cookies.get(PARASUT_STATE_COOKIE)?.value ?? ''
  if (!code || !state || !cookieState) return back('iptal')

  try {
    await completeConnect({ code, state, cookieState })
  } catch (err) {
    console.error('[parasut/callback] bağlantı kurulamadı', { message: err instanceof Error ? err.message : String(err) })
    return back('hata')
  }
  // Tek firma varsa seçim sorulmaz; birden fazlaysa yönetici panelden seçer.
  try {
    const companies = await listCompanies()
    if (companies.length === 1) await saveConnection({ company_id: companies[0].id, company_name: companies[0].name })
  } catch (err) {
    console.error('[parasut/callback] firmalar okunamadı', { message: err instanceof Error ? err.message : String(err) })
  }
  return back('tamam')
}
