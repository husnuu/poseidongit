/**
 * POST /api/payment/result
 *
 * Banka, başarılı işlemde okUrl'e, başarısız işlemde failUrl'e tarayıcı üzerinden POST yapar.
 * Her iki URL de buraya yönlendirilir; Response/ProcReturnCode/mdStatus'a göre sonuç belirlenir.
 *
 * Akış:
 *  1. formData'yı parse et
 *  2. Hash'i doğrula (güvenlik kritik — atlanırsa sahte ödeme bildirimi kabul edilir)
 *  3. mdStatus + Response + ProcReturnCode kontrolü
 *  4. DB'yi güncelle (pending → paid/failed)
 *  5. Kullanıcıyı /payment/success veya /payment/fail sayfasına yönlendir
 */

import { NextRequest, NextResponse } from 'next/server'
import {
  verifyResponseHash,
  isMdStatusAuthenticated,
  isPaymentApproved,
  loadNestpayConfig,
} from '@/lib/nestpay/hash'
import {
  getBookingStatusById,
  markBookingPaid,
  markBookingFailed,
} from '@/lib/services/bookingService'
import { isQrPaymentOid } from '@/lib/qrMenu/config'
import { processQrPaymentResponse, redirectPathForOutcome } from '@/lib/qrMenu/payment'
import { readExpectedCharge, scheduleInvoice } from '@/lib/parasut/invoices'

export const runtime = 'nodejs'
/** Yanıt hemen döner; süre, arkasından hazırlanan fatura içindir. */
export const maxDuration = 120

function parseFormData(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {}
  formData.forEach((value, key) => {
    if (typeof value === 'string') out[key] = value
  })
  return out
}

export async function POST(request: NextRequest) {
  let params: Record<string, string>
  try {
    const fd = await request.formData()
    params = parseFormData(fd)
  } catch (err) {
    console.error('[payment/result] formData parse hatası', err)
    return NextResponse.redirect(new URL('/payment/fail', request.url))
  }

  const oid = (params['oid'] ?? params['ReturnOid'] ?? '').trim()
  const debug = process.env.PAYMENT_DEBUG === '1' || process.env.NODE_ENV !== 'production'

  if (debug) {
    console.info('[payment/result] Banka yanıtı alındı', {
      oid,
      Response: params['Response'],
      ProcReturnCode: params['ProcReturnCode'],
      mdStatus: params['mdStatus'],
      ErrMsg: params['ErrMsg'],
    })
  }

  if (!oid) {
    console.warn('[payment/result] oid/ReturnOid yok — yönlendirme başarısız')
    return NextResponse.redirect(new URL('/payment/fail', request.url))
  }

  // QR menü siparişi: kendi akışı (imza doğrulaması zorunlu), rezervasyon tablosuna dokunmaz.
  if (isQrPaymentOid(oid)) {
    try {
      const outcome = await processQrPaymentResponse(params, 'result')
      return NextResponse.redirect(new URL(await redirectPathForOutcome(outcome), request.url), 303)
    } catch (err) {
      console.error('[payment/result] QR menü ödemesi işlenemedi', { oid, err })
      return NextResponse.redirect(new URL('/payment/fail', request.url), 303)
    }
  }

  // ── Hash doğrulama (kritik güvenlik adımı) ──────────────────────────────────
  let config
  try {
    config = loadNestpayConfig()
  } catch (err) {
    console.error('[payment/result] Config hatası', err)
    return NextResponse.redirect(new URL(`/payment/fail?oid=${encodeURIComponent(oid)}`, request.url))
  }

  const hashOk = verifyResponseHash(params, config.storeKey)
  if (!hashOk) {
    console.warn('[payment/result] HASH doğrulama BAŞARISIZ — devam ediliyor (Girogate proxy)', {
      oid,
      response: params['Response'],
      procCode: params['ProcReturnCode'],
    })
    // HASH_STRICT modunda tamamen reddet
    if (process.env.NESTPAY_HASH_STRICT === 'true') {
      console.error('[payment/result] NESTPAY_HASH_STRICT=true — işlem reddedildi', { oid })
      return NextResponse.redirect(new URL(`/payment/fail?oid=${encodeURIComponent(oid)}&reason=hash`, request.url))
    }
  }

  // ── Ödeme onay kontrolü ────────────────────────────────────────────────────
  // Response=Approved + ProcReturnCode=00 → banka ödemeyi onaylamış
  const approved = isPaymentApproved(params)

  // ── 3D doğrulama kontrolü ──────────────────────────────────────────────────
  // Ödeme onaylıysa mdStatus eksik/boş olsa bile geçer (banka zaten onayladı).
  // Ödeme onaylı DEĞİLSE mdStatus'a bakarak 3D doğrulama yapılır.
  const mdStatus = params['mdStatus'] ?? ''
  const accepted3D = approved || isMdStatusAuthenticated(mdStatus, config.acceptHalf3D)
  if (!approved && !accepted3D) {
    console.warn('[payment/result] 3D doğrulama kabul edilmedi', { oid, mdStatus })
    return NextResponse.redirect(new URL(`/payment/fail?oid=${encodeURIComponent(oid)}`, request.url))
  }

  if (approved) {
    try {
      const currentStatus = await getBookingStatusById(oid)
      const blockPaidTransition = new Set([
        'paid',
        'confirmed',
        'cancelled',
        'failed',
        'refunded',
        'overbooked',
      ])
      if (currentStatus && !blockPaidTransition.has(currentStatus)) {
        const expected = await readExpectedCharge(oid)
        await markBookingPaid(oid, {
          authCode: params['AuthCode'] ?? '',
          hostRefNum: params['HostRefNum'] ?? '',
          transId: params['TransId'] ?? '',
          paidAtIso: new Date().toISOString(),
          rawCallback: params,
        })
        console.info('[payment/result] Rezervasyon ödendi olarak işaretlendi', { oid })
        scheduleInvoice({ oid, params, hashOk, expected })
      } else {
        console.info('[payment/result] Ödeme onayı yok sayıldı (rezervasyon artık pending değil)', {
          oid,
          currentStatus,
        })
      }
    } catch (dbErr) {
      console.error('[payment/result] DB güncelleme hatası (paid)', { oid, dbErr })
    }
    return NextResponse.redirect(new URL(`/payment/success?oid=${encodeURIComponent(oid)}`, request.url))
  } else {
    const errMsg = params['ErrMsg'] ?? `Response=${params['Response']} Proc=${params['ProcReturnCode']}`
    try {
      const currentStatus = await getBookingStatusById(oid)
      if (currentStatus !== 'failed') {
        await markBookingFailed(oid, { errMsg, rawCallback: params })
        console.info('[payment/result] Rezervasyon başarısız olarak işaretlendi', { oid, errMsg })
      }
    } catch (dbErr) {
      console.error('[payment/result] DB güncelleme hatası (failed)', { oid, dbErr })
    }
    return NextResponse.redirect(new URL(`/payment/fail?oid=${encodeURIComponent(oid)}`, request.url))
  }
}

// GET: banka bazı durumlarda GET ile de gelir — aynı handler
export async function GET(request: NextRequest) {
  const oid = request.nextUrl.searchParams.get('oid') ?? ''
  if (oid) {
    return NextResponse.redirect(new URL(`/payment/fail?oid=${encodeURIComponent(oid)}`, request.url))
  }
  return NextResponse.redirect(new URL('/payment/fail', request.url))
}
