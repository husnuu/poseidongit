'use client'

import { useState } from 'react'
import { adminFetchInit } from '@/lib/adminRequestInit'

/** /api/admin/payment-links ve /api/admin/bookings/[id]/payment-link yanıtındaki `share`. */
export type PaymentLinkShareData = {
  url: string
  message: string
  whatsappUrl: string
  hasPhone: boolean
  email: string | null
  totalPrice: number
  amountDue: number
  remaining: number
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Eski tarayıcı / izin yok: geçici bir alan üzerinden kopyala.
    try {
      const el = document.createElement('textarea')
      el.value = text
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(el)
      return ok
    } catch {
      return false
    }
  }
}

const secondaryBtn =
  'inline-flex h-10 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3.5 text-sm font-semibold text-[#131719] hover:bg-zinc-50 disabled:opacity-60'

/**
 * Hazır ödeme linkini müşteriye ulaştırma kutusu: linki / mesajı kopyala, WhatsApp'ta
 * hazır mesajla aç, (e-posta kayıtlıysa) e-postayla gönder.
 */
/** Mesajı WhatsApp'ta görüneceği gibi gösterir: *yıldız* arası kalın. Kopyalanan metin değişmez. */
function renderMessagePreview(message: string) {
  return message.split(/(\*[^*\n]+\*)/g).map((part, i) =>
    /^\*[^*\n]+\*$/.test(part) ? (
      <strong key={i} className="font-semibold text-zinc-900">
        {part.slice(1, -1)}
      </strong>
    ) : (
      part
    )
  )
}

export default function PaymentLinkShare({
  bookingId,
  share,
  adminEmail,
}: {
  bookingId: string
  share: PaymentLinkShareData
  adminEmail?: string
}) {
  const [copied, setCopied] = useState<'link' | 'message' | 'failed' | null>(null)
  const [emailState, setEmailState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [emailError, setEmailError] = useState('')

  const copy = async (what: 'link' | 'message') => {
    const ok = await copyText(what === 'link' ? share.url : share.message)
    setCopied(ok ? what : 'failed')
    window.setTimeout(() => setCopied(null), 2200)
  }

  const sendEmail = async () => {
    setEmailState('sending')
    setEmailError('')
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(bookingId)}/send-payment-link`,
        adminFetchInit({ method: 'POST' }, { adminEmail: adminEmail ?? null })
      )
      const data = await res.json().catch(() => ({}))
      if (res.ok) setEmailState('sent')
      else {
        setEmailState('error')
        setEmailError(data.error || 'E-posta gönderilemedi.')
      }
    } catch {
      setEmailState('error')
      setEmailError('Bağlantı hatası.')
    }
  }

  return (
    <div>
      <label htmlFor={`pl-url-${bookingId}`} className="mb-1.5 block text-sm font-semibold text-zinc-600">
        Ödeme linki
      </label>
      <div className="flex gap-2">
        <input
          id={`pl-url-${bookingId}`}
          readOnly
          value={share.url}
          onFocus={(e) => e.currentTarget.select()}
          className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm text-[#131719] focus:border-primary focus:outline-none"
        />
        <button type="button" onClick={() => copy('link')} className={`${secondaryBtn} shrink-0`}>
          {copied === 'link' ? 'Kopyalandı' : 'Kopyala'}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={share.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark"
        >
          WhatsApp ile gönder
        </a>
        <button type="button" onClick={() => copy('message')} className={secondaryBtn}>
          {copied === 'message' ? 'Mesaj kopyalandı' : 'Mesajı kopyala'}
        </button>
        {share.email && (
          <button type="button" onClick={sendEmail} disabled={emailState === 'sending'} className={secondaryBtn}>
            {emailState === 'sending' ? 'Gönderiliyor…' : emailState === 'sent' ? 'E-posta gönderildi' : 'E-posta ile gönder'}
          </button>
        )}
      </div>

      <p className="mt-2 text-xs text-zinc-500">
        {share.hasPhone
          ? 'WhatsApp, müşterinin numarasıyla ve aşağıdaki hazır mesajla açılır; göndermek için onaylamanız yeterli.'
          : 'Telefon numarası olmadığı için WhatsApp kişi seçme ekranıyla açılır.'}
      </p>
      {copied === 'failed' && (
        <p role="alert" className="mt-2 text-sm font-semibold text-rose-700">
          Kopyalanamadı; linki seçip elle kopyalayın.
        </p>
      )}
      {emailState === 'sent' && share.email && (
        <p role="status" className="mt-2 text-sm font-semibold text-emerald-700">
          Ödeme linki {share.email} adresine gönderildi.
        </p>
      )}
      {emailState === 'error' && (
        <p role="alert" className="mt-2 text-sm font-semibold text-rose-700">
          {emailError}
        </p>
      )}

      <p className="mb-1.5 mt-4 text-sm font-semibold text-zinc-600">Gönderilecek mesaj</p>
      <p className="whitespace-pre-wrap break-words rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm leading-relaxed text-zinc-700">
        {renderMessagePreview(share.message)}
      </p>
    </div>
  )
}
