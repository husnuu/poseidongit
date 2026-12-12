import { NextResponse } from 'next/server'
import { authorizeAdmin } from '@/lib/adminAuthServer'
import {
  STAFF_PASSWORD_MIN,
  createStaffUser,
  isMissingStaffTable,
  isStaffRole,
  listStaffUsers,
} from '@/lib/staff/staffUsers'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function tableMissingResponse() {
  return NextResponse.json(
    { error: 'Personel tablosu yok. Supabase’de docs/supabase-biletci-checkin.sql dosyasını çalıştırın.', setupRequired: true },
    { status: 503 }
  )
}

/** GET /api/admin/staff — biletçi ve check-in hesapları. */
export async function GET(request: Request) {
  if (!(await authorizeAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    return NextResponse.json({ users: await listStaffUsers() })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (isMissingStaffTable(msg)) return tableMissingResponse()
    console.error('GET /api/admin/staff', msg)
    return NextResponse.json({ error: 'Liste yüklenemedi.' }, { status: 500 })
  }
}

/** POST /api/admin/staff { role, name, email, password } */
export async function POST(request: Request) {
  if (!(await authorizeAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  let body: Record<string, unknown> = {}
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 })
  }
  const role = body.role
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (!isStaffRole(role)) return NextResponse.json({ error: 'Rol seçin.' }, { status: 400 })
  if (!name) return NextResponse.json({ error: 'Ad gerekli.' }, { status: 400 })
  if (!EMAIL_REGEX.test(email)) return NextResponse.json({ error: 'Geçerli bir e-posta girin.' }, { status: 400 })
  if (password.length < STAFF_PASSWORD_MIN) {
    return NextResponse.json({ error: `Şifre en az ${STAFF_PASSWORD_MIN} karakter olmalı.` }, { status: 400 })
  }
  try {
    const user = await createStaffUser({ role, name, email, password })
    return NextResponse.json({ user })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (isMissingStaffTable(msg)) return tableMissingResponse()
    if (msg.startsWith('Bu e-posta')) return NextResponse.json({ error: msg }, { status: 409 })
    if (msg.startsWith('Bar, mutfak ve servis')) return NextResponse.json({ error: msg, setupRequired: true }, { status: 503 })
    console.error('POST /api/admin/staff', msg)
    return NextResponse.json({ error: 'Hesap oluşturulamadı.' }, { status: 500 })
  }
}
