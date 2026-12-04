import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { verifyAdminCredentials } from '@/lib/adminCredentials'
import { rateLimitResponse } from '@/lib/rateLimit'
import { verifyAdminLoginPanelToken } from '@/lib/adminLoginPanelToken'
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SEC,
  adminSessionCookieOptions,
  signAdminSessionToken,
} from '@/lib/adminSession'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: Request) {
  try {
    const limited = await rateLimitResponse(request, 'adminLogin')
    if (limited) return limited

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Geçersiz JSON' }, { status: 400 })
    }
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 })
    }
    const b = body as Record<string, unknown>
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : ''
    const password = typeof b.password === 'string' ? b.password : ''
    if (!email || !password) {
      return NextResponse.json({ error: 'E-posta ve şifre gerekli' }, { status: 400 })
    }

    if (!verifyAdminLoginPanelToken(b.panelToken)) {
      return NextResponse.json({ error: 'E-posta, şifre veya panel anahtarı hatalı' }, { status: 401 })
    }

    let user: Awaited<ReturnType<typeof verifyAdminCredentials>> = null
    try {
      user = await verifyAdminCredentials(email, password)
    } catch (e) {
      console.error('admin login', e instanceof Error ? e.message : e)
      return NextResponse.json({ error: 'Giriş şu an yapılamıyor' }, { status: 500 })
    }
    if (!user) {
      return NextResponse.json({ error: 'E-posta, şifre veya panel anahtarı hatalı' }, { status: 401 })
    }

    const token = await signAdminSessionToken({ sub: user.id, email: user.email })
    const jar = await cookies()
    jar.set(ADMIN_SESSION_COOKIE, token, adminSessionCookieOptions(ADMIN_SESSION_MAX_AGE_SEC))

    return NextResponse.json({ ok: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.includes('ADMIN_JWT_SECRET')) {
      return NextResponse.json({ error: 'Sunucu yapılandırması eksik (ADMIN_JWT_SECRET)' }, { status: 500 })
    }
    console.error('POST /api/admin/session/login', e)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}
