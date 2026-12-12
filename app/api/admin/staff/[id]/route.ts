import { NextResponse } from 'next/server'
import { authorizeAdmin } from '@/lib/adminAuthServer'
import { STAFF_PASSWORD_MIN, isStaffRole, updateStaffUser, type StaffRole } from '@/lib/staff/staffUsers'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** PATCH /api/admin/staff/:id { name?, isActive?, password?, role? } */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await authorizeAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await ctx.params
  let body: Record<string, unknown> = {}
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 })
  }
  const patch: { name?: string; isActive?: boolean; password?: string; role?: StaffRole } = {}
  if (typeof body.name === 'string') {
    const name = body.name.trim().slice(0, 80)
    if (!name) return NextResponse.json({ error: 'Ad boş olamaz.' }, { status: 400 })
    patch.name = name
  }
  if (typeof body.isActive === 'boolean') patch.isActive = body.isActive
  if (body.role !== undefined) {
    if (!isStaffRole(body.role)) return NextResponse.json({ error: 'Geçersiz rol.' }, { status: 400 })
    patch.role = body.role
  }
  if (typeof body.password === 'string') {
    if (body.password.length < STAFF_PASSWORD_MIN) {
      return NextResponse.json({ error: `Şifre en az ${STAFF_PASSWORD_MIN} karakter olmalı.` }, { status: 400 })
    }
    patch.password = body.password
  }
  try {
    const user = await updateStaffUser(id, patch)
    if (!user) return NextResponse.json({ error: 'Hesap bulunamadı.' }, { status: 404 })
    return NextResponse.json({ user })
  } catch (e) {
    console.error('PATCH /api/admin/staff/[id]', e)
    return NextResponse.json({ error: 'Güncellenemedi.' }, { status: 500 })
  }
}
