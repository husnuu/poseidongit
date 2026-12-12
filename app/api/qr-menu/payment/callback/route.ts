/**
 * POST /api/qr-menu/payment/callback — bankanın sunucudan sunucuya ödeme bildirimi.
 * Müşterinin tarayıcısı kapansa da ödeme bu bildirimle işlenir. Her durumda "OK" döner
 * (banka tekrar göndermeyi bunu görünce durdurur); işlem idempotenttir.
 */
import { NextRequest, NextResponse } from 'next/server'
import { processQrPaymentResponse } from '@/lib/qrMenu/payment'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function ok() {
  return new NextResponse('OK', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}

export async function POST(request: NextRequest) {
  try {
    const out: Record<string, string> = {}
    ;(await request.formData()).forEach((value, key) => {
      if (typeof value === 'string') out[key] = value
    })
    await processQrPaymentResponse(out, 'callback')
  } catch (e) {
    console.error('[qr-menu/payment/callback]', e)
  }
  return ok()
}
