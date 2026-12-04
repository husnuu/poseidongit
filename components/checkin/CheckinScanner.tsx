'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CameraOff, Loader2 } from 'lucide-react'
import type { StaffBookingView } from '@/lib/staff/bookingMoney'
import BookingCheckCard from '@/components/checkin/BookingCheckCard'
import { Alert, ui } from '@/components/staff/staffUi'

const SCANNER_ID = 'checkin-qr-reader'

type ScanResponse = { booking: StaffBookingView; autoBoarded: boolean; today: string }

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* desteklenmiyor */
  }
}

/**
 * QR okutma: kamera açık kalır; okunan bilet tamamı ödenmiş ve bugüne aitse otomatik
 * bindirilir (yeşil). Eksik ödeme / farklı gün / iptal durumunda uyarı kartı açılır.
 */
export default function CheckinScanner({
  today,
  onAction,
  onUnauthorized,
  onChanged,
}: {
  today: string
  onAction: (body: Record<string, unknown>) => Promise<{ booking?: StaffBookingView; error?: string }>
  onUnauthorized: () => void
  onChanged: () => void
}) {
  const scannerRef = useRef<import('html5-qrcode').Html5Qrcode | null>(null)
  const busyRef = useRef(false)
  const lastRef = useRef<{ code: string; at: number }>({ code: '', at: 0 })
  const [cameraOn, setCameraOn] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [manual, setManual] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ScanResponse | null>(null)

  const lookup = useCallback(
    async (code: string) => {
      const c = code.trim()
      if (!c || busyRef.current) return
      // Aynı QR kamerada birkaç kez okunur: kısa süre içinde tekrarını yok say.
      if (lastRef.current.code === c && Date.now() - lastRef.current.at < 4000) return
      lastRef.current = { code: c, at: Date.now() }
      busyRef.current = true
      setLoading(true)
      setError(null)
      try {
        const res = await fetch('/api/checkin/scan', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: c }),
        })
        if (res.status === 401) {
          onUnauthorized()
          return
        }
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          setError(data.error ?? 'Bilet okunamadı.')
          vibrate([80, 60, 80])
          busyRef.current = false
          return
        }
        setResult({ booking: data.booking, autoBoarded: !!data.autoBoarded, today: data.today ?? today })
        setManual('')
        vibrate(data.autoBoarded ? 120 : [200, 80, 200])
        if (data.autoBoarded) onChanged()
      } catch {
        setError('Bağlantı hatası.')
        busyRef.current = false
      } finally {
        setLoading(false)
      }
    },
    [onUnauthorized, onChanged, today]
  )

  const stopCamera = useCallback(async () => {
    const inst = scannerRef.current
    scannerRef.current = null
    setCameraOn(false)
    if (inst) {
      try {
        await inst.stop()
      } catch {
        /* zaten durmuş */
      }
      try {
        inst.clear()
      } catch {
        /* no-op */
      }
    }
  }, [])

  const startCamera = useCallback(async () => {
    setCameraError(null)
    try {
      const { Html5Qrcode } = await import('html5-qrcode')
      const inst = new Html5Qrcode(SCANNER_ID)
      scannerRef.current = inst
      await inst.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: (w: number, h: number) => { const s = Math.floor(Math.min(w, h) * 0.72); return { width: s, height: s } } },
        (text) => {
          if (!busyRef.current) void lookup(text)
        },
        () => {
          /* kare başına okunamadı — yok say */
        }
      )
      setCameraOn(true)
    } catch {
      scannerRef.current = null
      setCameraOn(false)
      setCameraError('Kamera açılamadı. Tarayıcıya kamera izni verin veya kodu elle girin.')
    }
  }, [lookup])

  useEffect(() => {
    void startCamera()
    return () => {
      void stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const closeResult = () => {
    setResult(null)
    busyRef.current = false
    lastRef.current = { code: lastRef.current.code, at: Date.now() }
  }

  const act = async (body: Record<string, unknown>): Promise<string | null> => {
    const r = await onAction(body)
    if (r.error) return r.error
    if (r.booking && result) {
      // Bu kartta bindirildiyse (bindir / tahsil et + bindir) yeşil "Bindi" göster.
      const boardedNow = body.action !== 'undo' && !!r.booking.checkedInAt
      const justBoarded = boardedNow && (result.autoBoarded || !result.booking.checkedInAt || body.action === 'collect')
      setResult({ ...result, booking: r.booking, autoBoarded: justBoarded })
    }
    onChanged()
    return null
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="relative overflow-hidden rounded-lg bg-[#111418]">
        <div id={SCANNER_ID} className="mx-auto aspect-square w-full max-w-[460px] [&_video]:!h-full [&_video]:!w-full [&_video]:object-cover" />
        {!cameraOn && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white/75">
            {cameraError ? <CameraOff className="h-8 w-8" /> : <Loader2 className="h-6 w-6 animate-spin" />}
            <p className="max-w-xs text-sm">{cameraError ?? 'Kamera başlatılıyor…'}</p>
            {cameraError && (
              <button type="button" onClick={() => void startCamera()} className="mt-1 rounded-md bg-white px-3.5 py-2 text-sm font-medium text-[#16191d]">
                Tekrar dene
              </button>
            )}
          </div>
        )}
        {cameraOn && (
          <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[13px] text-white/80">QR kodu çerçeveye tutun</p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          lastRef.current = { code: '', at: 0 }
          void lookup(manual)
        }}
      >
        <label className={ui.label} htmlFor="checkin-code">
          Kodla ara <span className="font-normal text-[#8a919a]">· kamera yoksa</span>
        </label>
        <div className="flex gap-2">
          <input
            id="checkin-code"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="MB-… ya da 8 haneli kod"
            className={`${ui.input} font-mono uppercase placeholder:font-sans placeholder:normal-case`}
          />
          <button type="submit" disabled={loading || !manual.trim()} className={ui.btnPrimary}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Kontrol et'}
          </button>
        </div>
      </form>
      {error && <Alert>{error}</Alert>}

      {result && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0d1117]/60 p-3 sm:items-center" role="dialog" aria-modal>
          <div className="max-h-[94dvh] w-full max-w-lg overflow-y-auto">
            <BookingCheckCard
              key={`${result.booking.id}-${result.booking.money.balance}-${result.booking.checkedInAt ?? ''}`}
              booking={result.booking}
              today={result.today}
              justBoarded={result.autoBoarded}
              onAction={act}
              onClose={closeResult}
            />
          </div>
        </div>
      )}
    </div>
  )
}
