import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { timingSafeEqual } from 'crypto'
import bcrypt from 'bcryptjs'
import { rateLimitResponse } from '@/lib/rateLimit'
import { verifyStaffLogin } from '@/lib/staff/staffUsers'
import { verifyAdminCredentials } from '@/lib/adminCredentials'
import {
  CHECKIN_SESSION_COOKIE,
  CHECKIN_SESSION_MAX_AGE_SEC,
  checkinSessionCookieOptions,
  isCheckinSessionConfigured,
  signCheckinSessionToken,
} from '@/lib/staff/checkinSession'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8')
  const bb = Buffer.from(b, 'utf8')
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

/** Eski/yedek tek hesap: CHECKIN_LOGIN_EMAIL + CHECKIN_PASSWORD_HASH (bcrypt) veya CHECKIN_LOGIN_PASSWORD. */
function verifyEnvLogin(email: string, password: string): boolean {
  const configured = process.env.CHECKIN_LOGIN_EMAIL?.trim().toLowerCase()
  if (!configured || email !== configured) return false
  const hash = process.env.CHECKIN_PASSWORD_HASH?.trim()
  if (hash?.startsWith('$2')) {
    try {
      return bcrypt.compareSync(password, hash)
    } catch {
      return false
    }
  }
  const plain = process.env.CHECKIN_LOGIN_PASSWORD
  return typeof plain === 'string' && plain.length > 0 && safeEqual(password, plain)
}

/**
 * POST /api/checkin/login — check-in girişi.
 * Yönetim paneli hesapları (admin_users: admin e-posta + şifre) ile girilir.
 * Personel sayfasında açılan "Check-in" hesapları ve env yedek hesabı da kabul edilir.
 */
export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, 'adminLogin')
  if (limited) return limited
  if (!isCheckinSessionConfigured()) {
    return NextResponse.json(
      { error: 'Check-in girişi sunucuda yapılandırılmamış (CHECKIN_JWT_SECRET).' },
      { status: 503 }
    )
  }
  let body: Record<string, unknown> = {}
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 })
  }
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (!email || !password) {
    return NextResponse.json({ error: 'E-posta ve şifre gerekli.' }, { status: 400 })
  }

  let identity: { id: string | null; name: string; email: string; adminId?: string } | null = null
  try {
    const admin = await verifyAdminCredentials(email, password)
    if (admin) identity = { id: null, name: admin.email, email: admin.email, adminId: admin.id }
  } catch (e) {
    console.error('[checkin/login] admin_users kontrolü başarısız', e)
  }
  if (!identity) {
    try {
      const staff = await verifyStaffLogin(email, password, 'checkin')
      if (staff.user) identity = { id: staff.user.id, name: staff.user.name, email: staff.user.email }
    } catch (e) {
      console.error('[checkin/login] staff_users kontrolü başarısız', e)
    }
  }
  if (!identity && verifyEnvLogin(email, password)) {
    identity = { id: null, name: 'Check-in', email }
  }
  if (!identity) {
    return NextResponse.json({ error: 'E-posta veya şifre hatalı.' }, { status: 401 })
  }

  const token = await signCheckinSessionToken(identity)
  const jar = await cookies()
  jar.set(CHECKIN_SESSION_COOKIE, token, checkinSessionCookieOptions(CHECKIN_SESSION_MAX_AGE_SEC))
  return NextResponse.json({ ok: true, name: identity.name })
}
