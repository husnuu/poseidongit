'use client'

/**
 * /payment/redirect
 *
 * Banka ödeme formunu otomatik olarak submit eden ara sayfa.
 * BookingWizard step-4 tamamlandıktan sonra sessionStorage'a
 * { action, fields } yazılır ve kullanıcı buraya yönlendirilir.
 *
 * Güvenlik: geri tuşuyla aynı xid'le iki kez işlem başlamasını
 * önlemek için form otomatik submit edildikten sonra sessionStorage
 * temizlenir. Sayfa render edilir edilmez form bankaya POST gönderir.
 */

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CircleAlert, LoaderCircle } from 'lucide-react'
import { Badge, Intro } from '@/components/booking-confirmation/TicketParts'
import styles from '@/components/booking-confirmation/Ticket.module.css'

const STORAGE_KEY = 'nestpay_payment_init'

type PaymentInit = {
  action: string
  fields: Record<string, string>
}

export default function PaymentRedirectPage() {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [init, setInit] = useState<PaymentInit | null>(null)

  useEffect(() => {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) {
      setError('Ödeme oturumu bulunamadı. Lütfen rezervasyon sayfasına geri dönün.')
      return
    }

    let parsed: PaymentInit
    try {
      parsed = JSON.parse(raw) as PaymentInit
    } catch {
      sessionStorage.removeItem(STORAGE_KEY)
      setError('Ödeme verisi bozuk. Lütfen tekrar deneyin.')
      return
    }

    if (!parsed.action || !parsed.fields || typeof parsed.fields !== 'object') {
      sessionStorage.removeItem(STORAGE_KEY)
      setError('Ödeme verisi eksik. Lütfen tekrar deneyin.')
      return
    }

    // sessionStorage'ı hemen temizle — geri tuşu ile xid çakışması önlenir
    sessionStorage.removeItem(STORAGE_KEY)
    setInit(parsed)
  }, [])

  // Form set edilince 1 frame bekleyip submit et
  useEffect(() => {
    if (!init) return
    const frame = requestAnimationFrame(() => {
      formRef.current?.submit()
    })
    return () => cancelAnimationFrame(frame)
  }, [init])

  if (error) {
    return (
      <div className={`${styles.page} ${styles.status}`}>
        <Intro title="Yönlendirme başarısız" text={error}>
          <Badge icon={CircleAlert} tone="red" />
        </Intro>
        <div className={styles.buttons}>
          <button type="button" onClick={() => router.back()} className={styles.button}>
            Geri dön
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={`${styles.page} ${styles.status}`}>
      <Intro title="Güvenli ödeme sayfasına geçiyorsunuz" text="Lütfen bekleyin, bu sayfayı kapatmayın.">
        <span className={styles.badge} role="status" aria-label="Yükleniyor">
          <LoaderCircle size={28} strokeWidth={1.75} className="animate-spin" aria-hidden />
        </span>
      </Intro>

      {/* Gizli otomatik form */}
      {init && (
        <form ref={formRef} action={init.action} method="POST" style={{ display: 'none' }}>
          {Object.entries(init.fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
        </form>
      )}
    </div>
  )
}
