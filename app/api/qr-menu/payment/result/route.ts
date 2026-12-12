/**
 * POST /api/qr-menu/payment/result — QR menü ödemesinde bankanın tarayıcı dönüşü (okUrl / failUrl).
 * Ödeme onaylı ve imzası doğrulanmışsa müşteri sipariş takip ekranına, başarısızsa menüye döner.
 * Sipariş durumu bu yanıta ve/veya sunucu bildirimine (callback) göre bir kez güncellenir.
 */
import { NextRequest, NextResponse } from 'next/server'
import { processQrPaymentResponse, redirectPathForOutcome } from '@/lib/qrMenu/payment'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function parseFormData(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {}
  fd.forEach((value, key) => {
    if (typeof value === 'string') out[key] = value
  })
  return out
}

export async function POST(request: NextRequest) {
  let params: Record<string, string>
  try {
    params = parseFormData(await request.formData())
  } catch {
    return NextResponse.redirect(new URL('/payment/fail', request.url), 303)
  }
  try {
    const outcome = await processQrPaymentResponse(params, 'result')
    return NextResponse.redirect(new URL(await redirectPathForOutcome(outcome), request.url), 303)
  } catch (e) {
    console.error('[qr-menu/payment/result]', e)
    return NextResponse.redirect(new URL('/payment/fail', request.url), 303)
  }
}

export async function GET(request: NextRequest) {
  return NextResponse.redirect(new URL('/payment/fail', request.url), 303)
}
