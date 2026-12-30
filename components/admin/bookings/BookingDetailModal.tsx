'use client'

import { useState, useEffect } from 'react'
import { X, ImageOff } from 'lucide-react'
import type { AdminBookingRow, BookingStatus } from '@/types/adminBookings'
import { MANUAL_SOURCE_LABELS } from '@/types/adminBookings'
import { additionalTravelerLabels } from '@/lib/bookingAdditionalTravelers'
import { extractMealPreferenceCountsFromBookingLike } from '@/lib/mealPreferenceCounts'
import { adminFetchInit } from '@/lib/adminRequestInit'
import PaymentLinkShare, { type PaymentLinkShareData } from '@/components/admin/bookings/PaymentLinkShare'

const REFUND_STATUS_LABELS: Record<string, string> = {
  requested: 'Talep alındı (admin onayı bekleniyor)',
  request_rejected: 'Talep reddedildi',
  refunded: 'İade edildi',
  partial_refunded: 'Kısmi iade',
  refund_pending: 'Gün sonu bekleniyor',
  refund_failed: 'İade başarısız',
}

const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Beklemede',
  paid: 'Ödendi',
  failed: 'Ödeme başarısız',
  cancelled: 'İptal',
}

interface BookingDetailModalProps {
  open: boolean
  onClose: () => void
  booking: AdminBookingRow | null
  getManageUrl: (bookingId: string) => string
  getVoucherPdfUrl: (bookingId: string, accessToken?: string | null) => string
  onStatusChange: (bookingId: string, status: BookingStatus) => void
  onAdminNoteSave: (bookingId: string, adminNote: string) => Promise<void>
  onRefund?: (bookingId: string, amount: number, reason: string) => Promise<{ ok: boolean; errMsg?: string | null; refundStatus?: string | null }>
  onSendPaymentLink?: (bookingId: string) => Promise<{ ok: boolean; url?: string; error?: string }>
  adminEmail?: string
  updating: boolean
}

export default function BookingDetailModal({
  open,
  onClose,
  booking,
  getManageUrl,
  getVoucherPdfUrl,
  onStatusChange,
  onAdminNoteSave,
  onRefund,
  onSendPaymentLink,
  adminEmail,
  updating,
}: BookingDetailModalProps) {
  const [adminNote, setAdminNote] = useState(booking?.adminNote ?? '')
  const [savingNote, setSavingNote] = useState(false)
  const [sendingLink, setSendingLink] = useState(false)
  const [linkResult, setLinkResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [linkShare, setLinkShare] = useState<PaymentLinkShareData | null>(null)
  const [linkShareLoading, setLinkShareLoading] = useState(false)

  const [showRefundPanel, setShowRefundPanel] = useState(false)
  const [refundAmount, setRefundAmount] = useState('')
  const [refundReason, setRefundReason] = useState('')
  const [refunding, setRefunding] = useState(false)
  const [refundMsg, setRefundMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (booking) {
      setAdminNote(booking.adminNote ?? '')
      setShowRefundPanel(false)
      setRefundAmount(String(booking.totalPrice ?? ''))
      setRefundReason('')
      setRefundMsg(null)
      setLinkResult(null)
    }
  }, [booking?.id, booking?.adminNote])

  useEffect(() => {
    setLinkShare(null)
  }, [booking?.id, booking?.status])

  /** Ödeme linkini ve müşteriye gönderilecek hazır mesajı getirir (kopyala / WhatsApp). */
  const handleShowPaymentLink = async () => {
    if (!booking) return
    setLinkShareLoading(true)
    setLinkResult(null)
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(booking.id)}/payment-link`,
        adminFetchInit({ method: 'POST' }, { adminEmail: adminEmail ?? null })
      )
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.share) setLinkShare(data.share as PaymentLinkShareData)
      else setLinkResult({ ok: false, text: data.error || 'Ödeme linki hazırlanamadı.' })
    } catch {
      setLinkResult({ ok: false, text: 'Bağlantı hatası.' })
    } finally {
      setLinkShareLoading(false)
    }
  }

  const handleSendPaymentLink = async () => {
    if (!booking || !onSendPaymentLink) return
    setSendingLink(true)
    setLinkResult(null)
    try {
      const result = await onSendPaymentLink(booking.id)
      setLinkResult({
        ok: result.ok,
        text: result.ok ? 'Ödeme linki e-posta ile gönderildi.' : result.error || 'Ödeme linki gönderilemedi.',
      })
    } finally {
      setSendingLink(false)
    }
  }

  if (!open) return null
  if (!booking) return null

  const totalPax = booking.counts.adult + booking.counts.child + booking.counts.infant
  const extraTravelers = booking.additionalTravelers ?? []
  const mealCounts = extractMealPreferenceCountsFromBookingLike({
    counts: booking.counts,
    mealPreference: booking.mealPreference,
    additionalTravelers: booking.additionalTravelers,
  })
  const extraLabels = additionalTravelerLabels({
    adult: booking.counts.adult,
    child: booking.counts.child,
    infant: booking.counts.infant,
  })

  const handleSaveNote = async () => {
    setSavingNote(true)
    try {
      await onAdminNoteSave(booking.id, adminNote)
    } finally {
      setSavingNote(false)
    }
  }

  const handleRefundSubmit = async () => {
    if (!onRefund || !booking) return
    const amount = parseFloat(refundAmount)
    if (isNaN(amount) || amount <= 0) {
      setRefundMsg({ ok: false, text: 'Geçerli bir tutar girin.' })
      return
    }
    if (amount > booking.totalPrice) {
      setRefundMsg({ ok: false, text: `İade tutarı (${amount}) orijinal satış tutarını (${booking.totalPrice}) geçemez.` })
      return
    }
    setRefunding(true)
    setRefundMsg(null)
    try {
      const res = await onRefund(booking.id, amount, refundReason)
      if (res.ok) {
        setRefundMsg({ ok: true, text: `İade başarılı. TransId: ${res.refundStatus ?? 'refunded'}` })
        setShowRefundPanel(false)
      } else {
        setRefundMsg({ ok: false, text: res.errMsg ?? 'İade başarısız.' })
      }
    } finally {
      setRefunding(false)
    }
  }

  const canRefund =
    !!onRefund &&
    booking.paymentStatus === 'paid' &&
    !!booking.nestpayTransId &&
    booking.refundStatus !== 'refunded' &&
    booking.refundStatus !== 'partial_refunded'

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-[#131719]/45 backdrop-blur-[2px]"
        aria-hidden
        onClick={onClose}
      />
      <div
        className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[#f1f5f9] bg-white shadow-[0_20px_60px_rgba(19,23,25,0.18)] sm:w-full"
        role="dialog"
        aria-modal
        aria-label="Rezervasyon detayı"
      >
        <div className="max-h-[85vh] overflow-y-auto sm:max-h-[90vh]">
          <div className="sticky top-0 flex items-center justify-between border-b border-[#f1f5f9] bg-white px-4 py-3.5 sm:px-5">
            <h3 className="text-base font-black text-[#131719] sm:text-lg">Rezervasyon Detayı</h3>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"
              aria-label="Kapat"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex gap-4">
              <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                {booking.tourCoverImageUrl ? (
                  <img
                    src={booking.tourCoverImageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-zinc-300">
                    <ImageOff className="h-8 w-8" aria-hidden />
                  </div>
                )}
              </div>
              <div>
                <h4 className="font-black text-[#131719]">{booking.tourTitle}</h4>
                <p className="text-sm text-zinc-500">{booking.date}{booking.time ? ` · ${booking.time}` : ''}</p>
                <p className="text-sm text-zinc-500">
                  {booking.className}
                  {booking.firstClassLocas?.length ? ` · Loca ${booking.firstClassLocas.join(', ')}` : booking.firstClassLoca ? ` · Loca ${booking.firstClassLoca}` : ''}
                </p>
              </div>
            </div>

            <div className="rounded-lg bg-zinc-50 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-400">Rezervasyonu yapan</p>
              <p className="font-bold text-[#131719]">{booking.customer.firstName} {booking.customer.lastName}</p>
              <p className="text-sm text-zinc-500">{booking.customer.email}</p>
              {booking.customer.phone && (
                <p className="text-sm text-zinc-500">{booking.customer.phone}</p>
              )}
            </div>

            {(booking.mealPreference?.label?.trim() || mealCounts.length > 0) && (
              <div className="rounded-lg border border-amber-100 bg-amber-50/80 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700">Yemek tercihi</p>
                {booking.mealPreference?.label?.trim() ? (
                  <p className="mt-1 text-sm font-bold text-[#131719]">{booking.mealPreference.label.trim()}</p>
                ) : null}
                {mealCounts.length > 0 && (
                  <p className="mt-1 text-xs text-zinc-500">
                    Dağılım:{' '}
                    {mealCounts
                      .map((x) => `${x.label} (${x.count})`)
                      .join(' · ')}
                  </p>
                )}
              </div>
            )}

            {extraTravelers.length > 0 && (
              <div className="rounded-lg border border-[#f1f5f9] bg-white p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-400">Diğer yolcular</p>
                <ul className="mt-2 space-y-1.5 text-sm text-zinc-700">
                  {extraTravelers.map((t, i) => (
                    <li key={`${t.firstName}-${t.lastName}-${i}`}>
                      <span className="text-zinc-400">{extraLabels[i] ?? `Yolcu ${i + 2}`}: </span>
                      <span className="font-bold text-[#131719]">{t.firstName} {t.lastName}</span>
                      {t.mealPreference?.label?.trim() ? (
                        <span className="text-zinc-400"> · Yemek: {t.mealPreference.label.trim()}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-400">Katılımcılar</p>
              <div className="mt-1 text-sm text-zinc-700">
                {booking.counts.adult > 0 && <span>{booking.counts.adult} Yetişkin</span>}
                {booking.counts.child > 0 && <span className="ml-2">{booking.counts.child} Çocuk</span>}
                {booking.counts.infant > 0 && <span className="ml-2">{booking.counts.infant} Bebek</span>}
                <span className="ml-2 text-zinc-400">Toplam {totalPax} kişi</span>
              </div>
            </div>

            {(booking.selectedExtras?.length ?? 0) > 0 && (
              <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-primary">Ekstralar</p>
                <ul className="mt-2 space-y-1.5 text-sm text-zinc-700">
                  {booking.selectedExtras!.map((extra) => (
                    <li key={extra.key} className="flex items-start justify-between gap-3">
                      <span>
                        <span className="font-bold text-[#131719]">{extra.title}</span>
                        {extra.note && (
                          <span className="block text-xs text-zinc-400">{extra.note}</span>
                        )}
                      </span>
                      <span className="shrink-0 font-bold text-[#131719]">
                        {extra.lineTotal.toLocaleString('tr-TR')} ₺
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Birim fiyat</span>
              <span className="text-[#131719]">
                {booking.totalPrice > 0
                  ? `${(booking.unitPrice ?? booking.totalPrice / (totalPax || 1)).toLocaleString('tr-TR')} ${booking.currency}`
                  : 'Fiyat belirtilmedi'}
              </span>
            </div>
            <div className="flex justify-between font-bold">
              <span className="text-zinc-600">Toplam</span>
              <span className="text-[#131719]">
                {booking.totalPrice > 0 ? `${booking.totalPrice.toLocaleString('tr-TR')} ${booking.currency}` : 'Fiyat belirtilmedi'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-zinc-500">Durum</span>
              <select
                value={booking.status}
                onChange={(e) => onStatusChange(booking.id, e.target.value as BookingStatus)}
                disabled={updating}
                className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-sm font-semibold text-[#131719] focus:border-primary focus:outline-none disabled:opacity-60"
              >
                <option value="pending">Beklemede</option>
                <option value="paid">Ödendi</option>
                <option value="failed">Ödeme başarısız</option>
                <option value="cancelled">İptal</option>
              </select>
              <span className="text-xs text-zinc-400">Referans: {booking.reference ?? booking.id.slice(0, 8)}…</span>
            </div>

            {(booking.paymentStatus ||
              booking.nestpayAuthCode ||
              booking.nestpayHostRefNum ||
              booking.nestpayTransId ||
              booking.paidAt ||
              booking.paymentLastError ||
              booking.paymentVerificationStatus) && (
              /* Bu panel hata bilgisini de (paymentLastError) gösterebiliyor —
                 deniz yeşili yalnızca pozitif durumlar için ayrıldığından
                 nötr teknik detay paneli olarak zinc tonuna çevrildi. */
              <div className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-3.5 text-sm">
                <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-500">Ödeme (NestPay)</p>
                <dl className="mt-2 space-y-1 text-zinc-700">
                  {booking.paymentStatus ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">payment_status</dt>
                      <dd className="font-medium">{booking.paymentStatus}</dd>
                    </div>
                  ) : null}
                  {booking.paymentVerificationStatus ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">HASH doğrulama</dt>
                      <dd className="font-medium">{booking.paymentVerificationStatus}</dd>
                    </div>
                  ) : null}
                  {booking.nestpayAuthCode ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">AuthCode</dt>
                      <dd className="font-mono text-xs">{booking.nestpayAuthCode}</dd>
                    </div>
                  ) : null}
                  {booking.nestpayHostRefNum ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">HostRefNum</dt>
                      <dd className="font-mono text-xs break-all">{booking.nestpayHostRefNum}</dd>
                    </div>
                  ) : null}
                  {booking.nestpayTransId ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">TransId</dt>
                      <dd className="font-mono text-xs break-all">{booking.nestpayTransId}</dd>
                    </div>
                  ) : null}
                  {booking.paidAt ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">paidAt</dt>
                      <dd>{new Date(booking.paidAt).toLocaleString('tr-TR')}</dd>
                    </div>
                  ) : null}
                  {booking.paymentLastError ? (
                    <div>
                      <dt className="text-zinc-500">Son hata</dt>
                      <dd className="mt-0.5 text-xs text-rose-800 break-words">{booking.paymentLastError}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            )}

            {/* İade bilgisi */}
            {booking.refundStatus && (
              <div className={`rounded-lg border p-3.5 text-sm ${booking.refundStatus === 'refund_failed' ? 'border-rose-200 bg-rose-50/60' : 'border-blue-100 bg-blue-50/60'}`}>
                <p className={`mb-2 text-[11px] font-bold uppercase tracking-wide ${booking.refundStatus === 'refund_failed' ? 'text-rose-700' : 'text-primary'}`}>İade / İptal</p>
                <dl className="space-y-1 text-zinc-700">
                  <div className="flex justify-between gap-2">
                    <dt className="text-zinc-500">Durum</dt>
                    <dd className="font-medium">{REFUND_STATUS_LABELS[booking.refundStatus] ?? booking.refundStatus}</dd>
                  </div>
                  {booking.refundRequestedAt && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Talep gönderildi</dt>
                      <dd className="text-right tabular-nums">
                        {new Date(booking.refundRequestedAt).toLocaleString('tr-TR', {
                          timeZone: 'Europe/Istanbul',
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </dd>
                    </div>
                  )}
                  {booking.refundAmount != null && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Tutar</dt>
                      <dd>{booking.refundAmount.toLocaleString('tr-TR')} {booking.currency}</dd>
                    </div>
                  )}
                  {booking.refundType && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Yöntem</dt>
                      <dd className="capitalize">{booking.refundType === 'void' ? 'Void (iptal)' : 'Credit (iade)'}</dd>
                    </div>
                  )}
                  {booking.refundTransId && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">TransId</dt>
                      <dd className="font-mono text-xs break-all">{booking.refundTransId}</dd>
                    </div>
                  )}
                  {booking.refundedAt && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Tarih</dt>
                      <dd>{new Date(booking.refundedAt).toLocaleString('tr-TR')}</dd>
                    </div>
                  )}
                  {booking.refundedBy && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Yapan</dt>
                      <dd>{booking.refundedBy}</dd>
                    </div>
                  )}
                  {booking.refundError && (
                    <div>
                      <dt className="text-zinc-500">Hata</dt>
                      <dd className="mt-0.5 text-xs text-rose-800 break-words">{booking.refundError}</dd>
                    </div>
                  )}
                </dl>
              </div>
            )}

            {/* Manuel iade paneli */}
            {canRefund && !showRefundPanel && (
              <button
                type="button"
                onClick={() => { setShowRefundPanel(true); setRefundMsg(null) }}
                className="w-full rounded-lg border-2 border-orange-300 bg-orange-50 px-3 py-2.5 text-sm font-bold text-orange-700 hover:bg-orange-100"
              >
                {booking.refundStatus === 'refund_failed' ? 'İadeyi Tekrar Dene' : 'İade Et'}
              </button>
            )}

            {refundMsg && (
              <div className={`rounded-lg px-3 py-2 text-sm font-semibold ${refundMsg.ok ? 'border border-emerald-200 bg-emerald-50 text-emerald-700' : 'border border-rose-200 bg-rose-50 text-rose-700'}`}>
                {refundMsg.text}
              </div>
            )}

            {showRefundPanel && (
              <div className="space-y-3 rounded-lg border-2 border-orange-200 bg-orange-50 p-4">
                <p className="text-sm font-bold text-orange-800">İade İşlemi</p>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-600">
                    İade tutarı ({booking.currency}) — tam: {booking.totalPrice.toLocaleString('tr-TR')}
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    max={booking.totalPrice}
                    step="0.01"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-600">Sebep (isteğe bağlı)</label>
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Müşteri talebi, hizmet iptali..."
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleRefundSubmit}
                    disabled={refunding}
                    className="flex-1 rounded-lg bg-orange-600 px-3 py-2 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                  >
                    {refunding ? 'İade yapılıyor…' : 'İadeyi Onayla'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRefundPanel(false)}
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-bold text-[#131719] hover:bg-zinc-50"
                  >
                    İptal
                  </button>
                </div>
              </div>
            )}

            <div className="text-sm">
              <span className="text-zinc-500">Kaynak: </span>
              <span className="font-semibold text-[#131719]">
                {booking.source === 'manual'
                  ? `Manuel · ${MANUAL_SOURCE_LABELS[booking.manualSource ?? ''] ?? booking.manualSource ?? 'Manuel'}`
                  : (MANUAL_SOURCE_LABELS.web ?? 'Web')}
              </span>
              {booking.createdByAdmin && (
                <span className="ml-2 text-zinc-400">(Admin tarafından oluşturuldu)</span>
              )}
            </div>

            {booking.staff && (booking.staff.channel === 'ticketer' || booking.staff.checkedInAt || booking.staff.collectedCash + booking.staff.collectedCard > 0) && (
              <div className="rounded-xl border border-[#e3ebf5] bg-[#f4f7fb] p-3.5 text-sm">
                <p className="mb-2 text-[11px] font-black uppercase tracking-wide text-primary">Satış &amp; tahsilat</p>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                  <dt className="text-zinc-500">Satan</dt>
                  <dd className="font-semibold text-[#131719]">{booking.staff.sellerName}</dd>
                  {booking.staff.paidCash > 0 && (
                    <>
                      <dt className="text-zinc-500">Nakit</dt>
                      <dd className="font-semibold text-[#131719]">{booking.staff.paidCash.toLocaleString('tr-TR')} ₺</dd>
                    </>
                  )}
                  {booking.staff.paidCard > 0 && (
                    <>
                      <dt className="text-zinc-500">Kart</dt>
                      <dd className="font-semibold text-[#131719]">{booking.staff.paidCard.toLocaleString('tr-TR')} ₺</dd>
                    </>
                  )}
                  {booking.staff.collectedCash + booking.staff.collectedCard > 0 && (
                    <>
                      <dt className="text-zinc-500">Binişte tahsil</dt>
                      <dd className="font-semibold text-[#131719]">
                        {(booking.staff.collectedCash + booking.staff.collectedCard).toLocaleString('tr-TR')} ₺
                      </dd>
                    </>
                  )}
                  <dt className="text-zinc-500">Kalan</dt>
                  <dd className={`font-bold ${booking.staff.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {booking.staff.balance > 0 ? `${booking.staff.balance.toLocaleString('tr-TR')} ₺` : 'Yok'}
                  </dd>
                  {booking.staff.checkedInAt && (
                    <>
                      <dt className="text-zinc-500">Bindi</dt>
                      <dd className="font-semibold text-[#131719]">
                        {new Date(booking.staff.checkedInAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                        {booking.staff.checkedInBy ? ` · ${booking.staff.checkedInBy}` : ''}
                      </dd>
                    </>
                  )}
                </dl>
              </div>
            )}

            {booking.createdAt && (
              <p className="text-xs text-zinc-400">
                Oluşturulma: {new Date(booking.createdAt).toLocaleString('tr-TR')}
              </p>
            )}

            <div className="flex flex-wrap gap-2 border-t border-[#f1f5f9] pt-4">
              <a
                href={getVoucherPdfUrl(booking.id, booking.accessToken)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex rounded-lg bg-[#131719] px-3.5 py-2 text-sm font-bold text-white hover:opacity-90"
              >
                PDF Bilet İndir
              </a>
              <a
                href={getManageUrl(booking.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-bold text-[#131719] hover:bg-zinc-50"
              >
                Rezervasyonu Yönet
              </a>
              {(booking.status === 'pending' || booking.status === 'failed') && !linkShare && (
                <button
                  type="button"
                  onClick={handleShowPaymentLink}
                  disabled={linkShareLoading}
                  className="inline-flex rounded-lg bg-primary px-3.5 py-2 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-60"
                >
                  {linkShareLoading ? 'Hazırlanıyor…' : 'Ödeme linkini göster'}
                </button>
              )}
              {/* E-postası olmayan kayıtta bu yol çalışmaz; link panelinden WhatsApp ile gönderilir. */}
              {booking.status === 'pending' && onSendPaymentLink && booking.customer.email?.trim() && !linkShare && (
                <button
                  type="button"
                  onClick={handleSendPaymentLink}
                  disabled={sendingLink}
                  className="inline-flex rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-bold text-[#131719] hover:bg-zinc-50 disabled:opacity-60"
                >
                  {sendingLink ? 'Gönderiliyor…' : 'Linki e-postayla gönder'}
                </button>
              )}
            </div>
            {linkResult && (
              <p className={`text-sm font-semibold ${linkResult.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{linkResult.text}</p>
            )}
            {linkShare && (
              <div className="border-t border-[#f1f5f9] pt-4">
                <PaymentLinkShare bookingId={booking.id} share={linkShare} adminEmail={adminEmail} />
              </div>
            )}

            <div className="border-t border-[#f1f5f9] pt-4">
              <label className="block text-sm font-bold text-[#131719]">Admin notu</label>
              <textarea
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                rows={2}
                className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-[#131719] focus:border-primary focus:outline-none"
                placeholder="İç not..."
              />
              <button
                type="button"
                onClick={handleSaveNote}
                disabled={savingNote}
                className="mt-2 rounded-lg bg-[#131719] px-3.5 py-1.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                {savingNote ? 'Kaydediliyor…' : 'Notu kaydet'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
