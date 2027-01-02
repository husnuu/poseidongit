/**
 * POST /api/payment/start
 *
 * Rezervasyon oluşturulduktan sonra NestPay ödeme formunu başlatır.
 * Body: { bookingId: string; token?: string; invoiceTckn?: string }
 * Yanıt: { action: string; fields: Record<string, string> }
 *
 * `token` (rezervasyonun erişim tokenı) yalnızca ödeme linki sayfasından gelir: kart
 * denemesi başarısız olmuş kayıt aynı linkten yeniden denenebilsin diye kullanılır.
 *
 * `invoiceTckn`: müşteri faturasını kendi T.C. kimlik numarasına isterse (boş metin = vazgeçti).
 *
 * Güvenlik: tutar asla client'tan alınmaz — DB'den çekilir.
 */

import { NextRequest, NextResponse } from 'next/server'
import { loadPendingBookingForPayment, reopenFailedBookingForRetry } from '@/lib/services/bookingService'
import { validateBookingAccessToken } from '@/lib/bookingAccessToken'
import { isAdminIssuedBooking } from '@/lib/paymentLinks/shared'
import { todayStrIstanbul } from '@/lib/istanbulTime'
import { buildPaymentFormFields, loadNestpayConfig } from '@/lib/nestpay/hash'
import { rateLimitResponse } from '@/lib/rateLimit'
import { PRIVATE_TOUR_CLASS_ID } from '@/lib/sanity/privateTour'
import { parseIdentityInput, saveIdentity } from '@/lib/parasut/identity'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  // Mevcut bir booking üzerinde "action" — /api/booking/cancel vb. ile aynı bucket.
  // Bir bookingId bilindiğinde bu endpoint'in sınırsız çağrılmasını (DB/Sanity okuma +
  // hash üretimi maliyeti) IP başına makul bir sınıra çeker.
  const limited = await rateLimitResponse(request, 'bookingAction')
  if (limited) return limited

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek gövdesi.' }, { status: 400 })
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  }

  const { bookingId, token, invoiceTckn } = body as Record<string, unknown>

  if (typeof bookingId !== 'string' || !bookingId.trim()) {
    return NextResponse.json({ error: 'bookingId zorunludur.' }, { status: 400 })
  }

  const id = bookingId.trim()

  const identity = parseIdentityInput(invoiceTckn)
  if (identity.kind === 'invalid') {
    return NextResponse.json({ error: 'T.C. kimlik numarası geçersiz.' }, { status: 400 })
  }

  // Ödeme linki: önceki kart denemesi başarısızsa kayıt `failed` kalır. Linkin sahibi
  // (token doğrulanır) yeniden denediğinde kayıt tekrar ödeme bekler duruma alınır.
  if (typeof token === 'string' && token.trim() && (await validateBookingAccessToken(id, token))) {
    await reopenFailedBookingForRetry(id, todayStrIstanbul())
  }

  // Booking'i DB'den yükle — tutar sunucu tarafında hesaplanır
  let snapshot
  try {
    snapshot = await loadPendingBookingForPayment(id)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg.includes('not found') || msg.includes('bulunamadı')) {
      return NextResponse.json({ error: 'Rezervasyon bulunamadı.' }, { status: 404 })
    }
    if (msg.includes('not awaiting payment')) {
      return NextResponse.json({ error: 'Bu rezervasyon ödeme bekliyor durumunda değil.' }, { status: 409 })
    }
    console.error('[payment/start] Booking yükleme hatası', { bookingId: id, msg })
    return NextResponse.json({ error: 'Rezervasyon yüklenemedi.' }, { status: 500 })
  }

  // Tur tarihi geçmiş bir kayıt (eski bir ödeme linki) artık ödeme almaz.
  if (snapshot.date && snapshot.date < todayStrIstanbul()) {
    return NextResponse.json({ error: 'Bu rezervasyonun tur tarihi geçmiş; ödeme alınamıyor.' }, { status: 409 })
  }

  // Nakit ödeme açık turlarda online ödeme engellenir.
  try {
    const { client } = await import('@/lib/sanity')
    const { supabase } = await import('@/lib/supabase')
    const { data: bookingRow } = await supabase
      .from('bookings')
      .select('tour_id, class_id, source, created_by_admin')
      .eq('id', id)
      .maybeSingle()
    // Yöneticinin açtığı kayıtta (ödeme linki) tutarı yönetici belirlemiştir; özel tur ve
    // kapıda ödemeli tur kısıtları yalnızca siteden gelen kayıtlar içindir.
    const adminIssued = isAdminIssuedBooking(bookingRow)
    // Özel tur talepleri ödeme almaz (bkz. lib/sanity/privateTour.ts).
    if (!adminIssued && bookingRow?.class_id === PRIVATE_TOUR_CLASS_ID) {
      return NextResponse.json(
        { error: 'Özel tur talepleri için online ödeme yoktur. Ekibimiz sizinle iletişime geçecek.' },
        { status: 400 }
      )
    }
    const tourId = typeof bookingRow?.tour_id === 'string' ? bookingRow.tour_id.trim() : ''
    if (tourId && !adminIssued) {
      const tourCash = await client.fetch<{ cashPaymentEnabled?: boolean } | null>(
        `*[_type == "tour" && (_id == $id || slug.current == $id)][0]{ cashPaymentEnabled }`,
        { id: tourId }
      )
      if (tourCash?.cashPaymentEnabled) {
        return NextResponse.json(
          { error: 'Bu tur için online ödeme kapalıdır. Ödeme kapıda nakit alınır.' },
          { status: 400 }
        )
      }
    }
  } catch {
    // Sanity kontrolü başarısızsa NestPay devam edebilir; nakit turlar API yanıtında cashPayment döner
  }

  let config
  try {
    config = loadNestpayConfig()
  } catch (err) {
    console.error('[payment/start] NestPay config hatası', err)
    return NextResponse.json({ error: 'Ödeme sistemi yapılandırılamadı.' }, { status: 500 })
  }

  await saveIdentity(snapshot.id, identity)

  const result = buildPaymentFormFields(
    {
      bookingId: snapshot.id,
      amount: snapshot.totalPrice,
      customerName: snapshot.name,
      customerEmail: snapshot.email,
    },
    config
  )

  console.info('[payment/start] Form alanları üretildi', {
    bookingId: snapshot.id,
    amount: snapshot.totalPrice,
    oid: result.fields.oid,
    gateway: config.gatewayUrl,
  })

  return NextResponse.json({ action: result.action, fields: result.fields })
}
