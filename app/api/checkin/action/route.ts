import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { supabase } from '@/lib/supabase'
import { getCheckinFromRequest } from '@/lib/staff/checkinSession'
import { getBookingRowById, isMissingCheckinColumn } from '@/lib/staff/checkinLookup'
import { bookingMoney, toStaffBookingView } from '@/lib/staff/bookingMoney'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const SQL_HINT = 'Veritabanı güncellemesi eksik (docs/supabase-biletci-checkin.sql). Yöneticiye haber verin.'

/**
 * POST /api/checkin/action
 *  { bookingId, action: 'board' }                         → bindir
 *  { bookingId, action: 'undo' }                          → bindirmeyi geri al
 *  { bookingId, action: 'collect', method: 'cash'|'card', amount?, board? } → kalanı tahsil et (+ bindir)
 */
export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, 'crewAction')
  if (limited) return limited
  const who = await getCheckinFromRequest(request)
  if (!who) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

  let body: Record<string, unknown> = {}
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 })
  }
  const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : ''
  const action = body.action
  if (action !== 'board' && action !== 'undo' && action !== 'collect') {
    return NextResponse.json({ error: 'Geçersiz işlem' }, { status: 400 })
  }
  const row = await getBookingRowById(bookingId)
  if (!row) return NextResponse.json({ error: 'Rezervasyon bulunamadı' }, { status: 404 })
  if (['cancelled', 'failed', 'refunded'].includes(String(row.status ?? ''))) {
    return NextResponse.json({ error: 'Bu rezervasyon iptal edilmiş.' }, { status: 409 })
  }

  const now = new Date().toISOString()
  const update: Record<string, unknown> = {}

  if (action === 'undo') {
    update.checked_in_at = null
    update.checked_in_by = null
  } else if (action === 'board') {
    update.checked_in_at = now
    update.checked_in_by = who.name
  } else {
    const method = body.method === 'card' ? 'card' : body.method === 'cash' ? 'cash' : null
    if (!method) return NextResponse.json({ error: 'Ödeme yöntemi seçin (nakit / kart).' }, { status: 400 })
    const money = bookingMoney(row)
    const amountRaw = body.amount == null || body.amount === '' ? money.balance : Number(body.amount)
    const amount = Math.round(Number(amountRaw) * 100) / 100
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Tahsil edilecek tutar 0’dan büyük olmalı.' }, { status: 400 })
    }
    if (amount > money.balance + 0.009) {
      return NextResponse.json({ error: `En fazla kalan tutar (${money.balance} ₺) tahsil edilebilir.` }, { status: 400 })
    }
    const col = method === 'cash' ? 'balance_collected_cash' : 'balance_collected_card'
    const prev = Number((row as Record<string, unknown>)[col] ?? 0) || 0
    update[col] = Math.round((prev + amount) * 100) / 100
    update.balance_collected_at = now
    update.balance_collected_by = who.name
    // Kapıda ödemeli (beklemede) kayıt tamamen ödendiyse onaylı olur.
    if (row.status === 'pending' && amount >= money.balance - 0.009) update.status = 'paid'
    if (body.board !== false) {
      update.checked_in_at = now
      update.checked_in_by = who.name
    }
  }

  const { data, error } = await supabase.from('bookings').update(update).eq('id', row.id).select('*').maybeSingle()
  if (error) {
    if (isMissingCheckinColumn(error.message)) {
      return NextResponse.json({ error: SQL_HINT }, { status: 503 })
    }
    console.error('[checkin/action] güncellenemedi', error.message)
    return NextResponse.json({ error: 'Kaydedilemedi.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true, booking: toStaffBookingView((data ?? { ...row, ...update }) as typeof row) })
}
