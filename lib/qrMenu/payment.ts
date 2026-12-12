import {
  buildPaymentFormFields,
  isMdStatusAuthenticated,
  isPaymentApproved,
  loadNestpayConfig,
  verifyCallbackHash,
  verifyResponseHash,
} from '@/lib/nestpay/hash'
import { smartRefund } from '@/lib/nestpay-refund'
import { getBaseUrl } from '@/lib/seo'
import { isQrPaymentOid } from './config'
import {
  createPaymentAttempt,
  getOrder,
  getPaymentAttempt,
  getSoldOutIds,
  getLocationByCode,
  logOrderEvent,
  updateOrderIf,
  updatePaymentAttempt,
} from './db'
import { QrOrderError, authorizeCustomerOrder, isPendingOrderExpired, markOrderPaid, orderingState } from './orders'
import type { QrActor, QrOrder } from './types'
import { onboardOrderPath, onboardPath } from '@/lib/onboard/paths'

/**
 * QR menü ödemeleri — sitenin mevcut İş Bankası NestPay (3D Pay Hosting) altyapısı.
 *
 * Güvenlik kuralları:
 *  - Tutar her zaman veritabanındaki siparişten alınır, istemciden asla.
 *  - Sipariş yalnızca banka yanıtının imzası (HASH) doğrulanır, "Approved / 00" ise ve
 *    bildirilen tutar deneme tutarıyla aynıysa ödendi sayılır. İmzası doğrulanamayan "onaylı"
 *    yanıt otomatik kabul edilmez: sipariş "Doğrulama bekliyor" olur, personel ekranına düşmez;
 *    yönetici banka panelinden kontrol edip onaylar (Ödeme sorunları sekmesi).
 *  - Her deneme ayrı oid alır; aynı oid için tekrar gelen bildirimler siparişi bir kez işler.
 */

export function qrTrackPath(code: string, orderId: string, token: string): string {
  return onboardOrderPath(code, orderId, token)
}

export async function startQrPayment(orderId: string, token: unknown): Promise<
  | { kind: 'form'; action: string; fields: Record<string, string> }
  | { kind: 'already_paid'; trackPath: string }
> {
  const secret = await authorizeCustomerOrder(orderId, token)
  if (secret.paymentStatus === 'paid' || secret.status !== 'awaiting_payment') {
    return { kind: 'already_paid', trackPath: qrTrackPath(secret.locationCode, secret.id, secret.accessToken) }
  }
  if (isPendingOrderExpired(secret.createdAt)) {
    throw new QrOrderError('expired', 'Bu sipariş zaman aşımına uğradı. Lütfen sepetinizden yeniden ödeme başlatın.')
  }

  const location = await getLocationByCode(secret.locationCode)
  if (!location) throw new QrOrderError('location_not_found', 'Bu QR kod geçerli değil.')
  const state = await orderingState(location)
  if (!state.open) throw new QrOrderError('ordering_closed', state.message || 'Şu anda online sipariş alınmıyor.')

  const order = await getOrder(orderId)
  if (!order) throw new QrOrderError('not_found', 'Sipariş bulunamadı.')
  // Sipariş oluşturulduktan sonra tükenen ürün varsa ödeme başlatılmaz.
  const soldOut = await getSoldOutIds()
  const gone = order.items.filter((i) => soldOut.has(i.itemId)).map((i) => i.itemId)
  if (gone.length) throw new QrOrderError('sold_out', 'Sepetinizdeki bazı ürünler az önce tükendi.', { ids: gone })

  const config = loadNestpayConfig()
  const oid = await createPaymentAttempt(order.id, order.total)
  await updateOrderIf(order.id, { status: ['awaiting_payment'] }, { payment_oid: oid })
  await logOrderEvent(order.id, 'payment_start', { type: 'customer' }, { detail: oid })

  const base = getBaseUrl()
  const result = buildPaymentFormFields(
    {
      bookingId: oid,
      amount: order.total,
      lang: order.locale === 'tr' ? 'tr' : 'en',
      urls: {
        ok: `${base}/api/qr-menu/payment/result`,
        fail: `${base}/api/qr-menu/payment/result`,
        callback: `${base}/api/qr-menu/payment/callback`,
      },
    },
    config,
  )
  return { kind: 'form', action: result.action, fields: result.fields }
}

export type QrPaymentOutcome =
  | { kind: 'paid'; order: QrOrder }
  | { kind: 'unverified'; order: QrOrder | null }
  | { kind: 'failed'; order: QrOrder | null }
  | { kind: 'duplicate'; order: QrOrder | null }
  | { kind: 'unknown' }

function parseAmount(v: string | undefined): number | null {
  if (!v) return null
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** Banka yanıtı (tarayıcı dönüşü veya sunucu-sunucu bildirimi). İdempotent. */
export async function processQrPaymentResponse(params: Record<string, string>, source: 'result' | 'callback'): Promise<QrPaymentOutcome> {
  const oid = (params['oid'] ?? params['ReturnOid'] ?? '').trim()
  if (!isQrPaymentOid(oid)) return { kind: 'unknown' }
  const attempt = await getPaymentAttempt(oid)
  if (!attempt) {
    console.warn('[qr-payment] bilinmeyen oid', { oid, source })
    return { kind: 'unknown' }
  }

  const config = loadNestpayConfig()
  const hashOk = source === 'callback' ? verifyCallbackHash(params, config.storeKey) : verifyResponseHash(params, config.storeKey)
  const approved = isPaymentApproved(params)
  const mdOk = isMdStatusAuthenticated(params['mdStatus'], config.acceptHalf3D)
  const amount = parseAmount(params['amount'])
  const amountOk = amount == null || Math.abs(amount - attempt.amount) < 0.005
  const system: QrActor = { type: 'system', name: source === 'callback' ? 'Banka bildirimi' : 'Banka yanıtı' }
  const authFields = {
    auth_code: params['AuthCode'] || null,
    host_ref_num: params['HostRefNum'] || null,
    trans_id: params['TransId'] || null,
  }

  if (approved && hashOk && amountOk) {
    await updatePaymentAttempt(oid, { status: 'approved', error: null, raw: safeRaw(params), ...authFields }, ['started', 'failed', 'unverified', 'approved'])
    const paid = await markOrderPaid(attempt.orderId, {
      oid,
      authCode: params['AuthCode'],
      hostRefNum: params['HostRefNum'],
      transId: params['TransId'],
    }, system)
    if (paid) return { kind: 'paid', order: paid }
    const order = await getOrder(attempt.orderId)
    if (order?.paymentStatus === 'paid' && order.payment.oid === oid) return { kind: 'paid', order }
    if (order?.paymentStatus === 'paid') {
      // Sipariş başka bir denemeyle zaten ödenmişti: bu ikinci çekim iade edilmeli.
      const changed = await updatePaymentAttempt(oid, { status: 'duplicate' }, ['approved'])
      if (changed) {
        await logOrderEvent(attempt.orderId, 'payment_duplicate', system, { detail: `Mükerrer ödeme ${oid} · ${attempt.amount} TL — iade gerekli` })
      }
      return { kind: 'duplicate', order }
    }
    // Ödenmemiş ama artık ödeme beklemiyor (ör. iptal) — yöneticinin görmesi için.
    await updatePaymentAttempt(oid, { status: 'duplicate' }, ['approved'])
    await logOrderEvent(attempt.orderId, 'payment_duplicate', system, { detail: `Ödeme sipariş kapandıktan sonra geldi ${oid}` })
    return { kind: 'duplicate', order }
  }

  if (approved) {
    // Banka onay dedi ama imza / tutar doğrulanamadı → otomatik kabul yok.
    const reason = !hashOk ? 'Banka yanıtının imzası doğrulanamadı' : `Tutar uyuşmuyor (${amount} ≠ ${attempt.amount})`
    console.warn('[qr-payment] onaylı ama doğrulanamayan yanıt', { oid, source, hashOk, amountOk, mdOk })
    const changed = await updatePaymentAttempt(oid, { status: 'unverified', error: reason, raw: safeRaw(params), ...authFields }, ['started', 'failed'])
    const order = await updateOrderIf(attempt.orderId, { status: ['awaiting_payment'], paymentStatus: ['pending', 'failed'] }, {
      payment_status: 'unverified',
      payment_oid: oid,
      payment_error: reason,
    })
    if (changed) await logOrderEvent(attempt.orderId, 'payment_unverified', system, { detail: `${reason} · ${oid}` })
    return { kind: 'unverified', order: order ?? (await getOrder(attempt.orderId)) }
  }

  const errMsg = (params['ErrMsg'] || `Response=${params['Response'] ?? ''} Proc=${params['ProcReturnCode'] ?? ''} mdStatus=${params['mdStatus'] ?? ''}`).slice(0, 300)
  const changed = await updatePaymentAttempt(oid, { status: 'failed', error: errMsg, raw: safeRaw(params) }, ['started'])
  const order = await updateOrderIf(attempt.orderId, { status: ['awaiting_payment'], paymentStatus: ['pending'] }, {
    payment_status: 'failed',
    payment_error: errMsg,
  })
  if (changed) await logOrderEvent(attempt.orderId, 'payment_failed', system, { detail: errMsg })
  return { kind: 'failed', order: order ?? (await getOrder(attempt.orderId)) }
}

/** Kart numarası vb. hassas alan saklanmasın (banka zaten maskeli döner; yine de süz). */
function safeRaw(params: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(params)) {
    if (/^(pan|cv2|cvv|Ecom_Payment_Card|cardnumber|storekey|hash)/i.test(k)) continue
    out[k] = String(v).slice(0, 300)
  }
  return out
}

/** Banka yanıtının dönüş adresi: takip ekranı ya da menü (başarısız ödeme). */
export async function redirectPathForOutcome(outcome: QrPaymentOutcome): Promise<string> {
  if (outcome.kind === 'unknown') return '/payment/fail'
  const order = outcome.order
  if (!order) return '/payment/fail'
  const { getOrderSecret } = await import('./db')
  const secret = await getOrderSecret(order.id)
  if (!secret) return '/payment/fail'
  if (outcome.kind === 'failed') return onboardPath(secret.locationCode, { view: 'menu', extra: { odeme: 'basarisiz' } })
  return qrTrackPath(secret.locationCode, secret.id, secret.accessToken)
}

// ─── Yönetici: doğrulanamayan ödemeyi onayla, iade ─────────────────────────────

export async function confirmUnverifiedPayment(orderId: string, actor: QrActor): Promise<QrOrder | null> {
  const order = await getOrder(orderId)
  if (!order || order.paymentStatus !== 'unverified' || !order.payment.oid) {
    throw new QrOrderError('conflict', 'Bu sipariş doğrulama beklemiyor.')
  }
  await updatePaymentAttempt(order.payment.oid, { status: 'approved' }, ['unverified'])
  const paid = await markOrderPaid(orderId, { oid: order.payment.oid }, actor, 'Banka panelinden kontrol edilip elle onaylandı')
  return paid ?? (await getOrder(orderId))
}

export async function rejectUnverifiedPayment(orderId: string, actor: QrActor): Promise<QrOrder | null> {
  const order = await getOrder(orderId)
  if (!order || order.paymentStatus !== 'unverified') throw new QrOrderError('conflict', 'Bu sipariş doğrulama beklemiyor.')
  if (order.payment.oid) await updatePaymentAttempt(order.payment.oid, { status: 'failed', error: 'Yönetici: ödeme bulunamadı' }, ['unverified'])
  const u = await updateOrderIf(orderId, { paymentStatus: ['unverified'] }, { payment_status: 'failed', payment_error: 'Yönetici: bankada ödeme bulunamadı' })
  if (u) await logOrderEvent(orderId, 'payment_rejected', actor, { detail: 'Bankada ödeme bulunamadı' })
  return u ?? (await getOrder(orderId))
}

/** İptal edilmiş, ödenmiş siparişin iadesi: bankadan (NestPay iptal/iade) ya da elden. */
export async function refundOrder(
  orderId: string,
  method: 'bank' | 'cash' | 'other',
  note: string | null,
  actor: QrActor,
): Promise<{ order: QrOrder | null; ok: boolean; message: string }> {
  const order = await getOrder(orderId)
  if (!order || order.paymentStatus !== 'paid') throw new QrOrderError('not_found', 'Sipariş bulunamadı.')
  if (order.status !== 'cancelled') throw new QrOrderError('conflict', 'Önce siparişi iptal edin. İade yalnızca iptal edilen siparişlerde yapılır.')
  if (order.refundStatus === 'refunded') return { order, ok: true, message: 'Bu sipariş zaten iade edildi.' }
  const by = actor.name ?? ''

  if (method === 'bank') {
    if (!order.payment.oid) throw new QrOrderError('conflict', 'Banka işlem numarası yok; elden iade olarak işaretleyin.')
    let result
    try {
      result = await smartRefund({ orderId: order.payment.oid, paidAt: order.paidAt })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      await updateOrderIf(orderId, {}, { refund_status: 'failed', refund_error: msg.slice(0, 300) })
      await logOrderEvent(orderId, 'refund_failed', actor, { detail: msg })
      return { order: await getOrder(orderId), ok: false, message: `Banka iadesi yapılamadı: ${msg}` }
    }
    if (!result.ok) {
      const msg = result.errMsg === 'GUN_SONU_BEKLENIYOR' ? 'Banka gün sonu bekleniyor; yarın tekrar deneyin.' : result.errMsg || `Banka kodu ${result.procReturnCode ?? '?'}`
      await updateOrderIf(orderId, {}, { refund_status: 'failed', refund_error: msg.slice(0, 300) })
      await logOrderEvent(orderId, 'refund_failed', actor, { detail: msg })
      return { order: await getOrder(orderId), ok: false, message: `Banka iadesi yapılamadı: ${msg}` }
    }
    const u = await updateOrderIf(orderId, { refundStatus: ['pending', 'failed', 'none'] }, {
      refund_status: 'refunded',
      refund_amount: order.total,
      refund_method: 'bank',
      refund_note: [result.refundType === 'void' ? 'Banka iptali (void)' : 'Banka iadesi (credit)', note].filter(Boolean).join(' · '),
      refund_error: null,
      refunded_at: new Date().toISOString(),
      refunded_by: by,
    })
    await logOrderEvent(orderId, 'refund', actor, { detail: `Bankadan iade · ${order.total} TL · ${result.refundType}` })
    return { order: u ?? (await getOrder(orderId)), ok: true, message: 'İade bankaya iletildi ve onaylandı.' }
  }

  const u = await updateOrderIf(orderId, { refundStatus: ['pending', 'failed', 'none'] }, {
    refund_status: 'refunded',
    refund_amount: order.total,
    refund_method: method,
    refund_note: note,
    refund_error: null,
    refunded_at: new Date().toISOString(),
    refunded_by: by,
  })
  await logOrderEvent(orderId, 'refund', actor, { detail: `${method === 'cash' ? 'Elden nakit' : 'Diğer'} iade · ${order.total} TL${note ? ` · ${note}` : ''}` })
  return { order: u ?? (await getOrder(orderId)), ok: true, message: 'İade kaydedildi.' }
}

/** Mükerrer çekimin iadesi (sipariş başka denemeyle ödenmiş). */
export async function refundDuplicateAttempt(oid: string, method: 'bank' | 'manual', actor: QrActor): Promise<{ ok: boolean; message: string }> {
  const attempt = await getPaymentAttempt(oid)
  if (!attempt || attempt.status !== 'duplicate') throw new QrOrderError('conflict', 'Bu ödeme iade beklemiyor.')
  if (method === 'bank') {
    const result = await smartRefund({ orderId: oid, paidAt: attempt.updatedAt })
    if (!result.ok) {
      const msg = result.errMsg === 'GUN_SONU_BEKLENIYOR' ? 'Banka gün sonu bekleniyor; yarın tekrar deneyin.' : result.errMsg || `Banka kodu ${result.procReturnCode ?? '?'}`
      await logOrderEvent(attempt.orderId, 'refund_failed', actor, { detail: `Mükerrer ödeme ${oid}: ${msg}` })
      return { ok: false, message: `Banka iadesi yapılamadı: ${msg}` }
    }
  }
  await updatePaymentAttempt(oid, { status: 'refunded' }, ['duplicate'])
  await logOrderEvent(attempt.orderId, 'refund', actor, {
    detail: `Mükerrer ödeme ${method === 'bank' ? 'bankadan iade edildi' : 'iade edildi olarak işaretlendi'} · ${oid} · ${attempt.amount} TL`,
  })
  return { ok: true, message: 'Mükerrer ödeme iade edildi.' }
}
