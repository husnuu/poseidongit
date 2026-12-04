import { NextResponse } from 'next/server'
import { rateLimitResponse } from '@/lib/rateLimit'
import { supabase } from '@/lib/supabase'
import { getCheckinFromRequest } from '@/lib/staff/checkinSession'
import { findBookingByCode, isMissingCheckinColumn } from '@/lib/staff/checkinLookup'
import { toStaffBookingView } from '@/lib/staff/bookingMoney'
import { todayStrIstanbul } from '@/lib/istanbulTime'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * POST /api/checkin/scan { code } — QR / kod okutma.
 * Bilet geçerli, bugüne ait, tamamı ödenmiş ve daha önce okutulmamışsa yolcu otomatik
 * bindirilir. Aksi halde bindirmeden bilgi + uyarı döner (tahsilat / onay check-in ekranında).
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
  const code = typeof body.code === 'string' ? body.code.slice(0, 600) : ''
  if (!code.trim()) return NextResponse.json({ error: 'Kod okunamadı' }, { status: 400 })

  const row = await findBookingByCode(code)
  if (!row) return NextResponse.json({ error: 'Bilet bulunamadı. Kodu kontrol edin.' }, { status: 404 })

  const today = todayStrIstanbul()
  let view = toStaffBookingView(row)
  const cancelled = ['cancelled', 'failed', 'refunded'].includes(view.status)
  const wrongDate = view.date !== today
  const alreadyBoarded = !!view.checkedInAt
  const fullyPaid = view.money.balance <= 0 && view.status !== 'pending'

  let autoBoarded = false
  if (!cancelled && !wrongDate && !alreadyBoarded && fullyPaid) {
    const now = new Date().toISOString()
    let { error } = await supabase
      .from('bookings')
      .update({ checked_in_at: now, checked_in_by: who.name })
      .eq('id', row.id)
    if (error && isMissingCheckinColumn(error.message)) {
      // checked_in_by sütunu yoksa yine de bindir.
      ;({ error } = await supabase.from('bookings').update({ checked_in_at: now }).eq('id', row.id))
    }
    if (error) {
      console.error('[checkin/scan] güncellenemedi', error.message)
      return NextResponse.json({ error: 'Bindirme kaydedilemedi.' }, { status: 500 })
    }
    autoBoarded = true
    view = { ...view, checkedInAt: now, checkedInBy: who.name }
  }

  return NextResponse.json({
    ok: true,
    today,
    booking: view,
    autoBoarded,
    flags: { cancelled, wrongDate, alreadyBoarded, fullyPaid },
  })
}
