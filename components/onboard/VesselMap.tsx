'use client'

import { Hand, MapPin, Maximize2, RotateCw, Ship, TriangleAlert, WifiOff, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { VESSEL_MAP_EMBED_PATH, VESSEL_MAP_HEIGHT } from '@/lib/onboard/config'
import type { OnboardText } from '@/lib/onboard/text'
import type { VesselInfo } from '@/lib/onboard/types'
import { track } from './clientStore'
import { BTN_OUTLINE, BTN_PRIMARY, INK, MUTED, NAVY, SectionTitle } from './ui'

/**
 * "Denizde Neredeyiz?" — Poseidon 2'nin konumu.
 *
 * Varsayılan: yalnızca "Konuma bak" düğmesi (harita sağlayıcısının sayfası yeni sekmede açılır).
 * Yönetici haritayı açtığında, resmî aismap.js'yi çalıştıran /onboard/harita sayfası iframe ile
 * gösterilir. Konum, hız ve rota yalnızca o haritada görünür; portal hiçbirini kendisi üretmez.
 * Misafire sağlayıcı adı ya da uyarı metni gösterilmez (yönetimin isteği); haritanın kendi
 * logosu iframe'in içinde kalır.
 */
export function VesselMap({ vessel, t }: { vessel: VesselInfo; t: OnboardText }) {
  return (
    <section className="border-t border-[#e4e8ee] px-4 py-7" data-testid="vessel-map">
      <SectionTitle>{t.whereAreWe}</SectionTitle>
      {vessel.embed ? (
        <EmbeddedMap vessel={vessel} t={t} />
      ) : (
        <OpenLink vessel={vessel} label={t.vesselOpen} className={`${BTN_OUTLINE} h-12 w-full`} testId="vessel-open" />
      )}
    </section>
  )
}

function OpenLink({ vessel, label, className, testId }: { vessel: VesselInfo; label: string; className: string; testId?: string }) {
  return (
    <a href={vessel.mapUrl} target="_blank" rel="noopener noreferrer" onClick={() => track('vessel:open')} className={className} data-testid={testId}>
      <MapPin className="h-[18px] w-[18px] shrink-0" aria-hidden />
      {label}
    </a>
  )
}

type Status = 'idle' | 'loading' | 'ready' | 'error'
/** Bu süre içinde VesselFinder haritası yüklenmezse hata gösterilir. */
const LOAD_TIMEOUT_MS = 20_000

function EmbeddedMap({ vessel, t }: { vessel: VesselInfo; t: OnboardText }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const fullBtnRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const nativeFull = useRef(false)
  const [near, setNear] = useState(false)
  const [online, setOnline] = useState(true)
  const [status, setStatus] = useState<Status>('idle')
  const [attempt, setAttempt] = useState(0)
  const [active, setActive] = useState(false)
  const [full, setFull] = useState(false)

  // Bağlantı durumu (sunucuda bilinmez; ilk çizimden sonra okunur).
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  // Harita, bölüm ekrana yaklaşınca yüklenir (ana ekranın açılışını yavaşlatmaz).
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: '300px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Yüklenmiş harita bağlantı kopunca yerinde kalır; yüklenmemişse bağlantı gelince yeniden denenir.
  const showFrame = near && status !== 'error' && (online || status === 'ready')

  useEffect(() => {
    if (!showFrame || status === 'ready') return
    setStatus('loading')
    const id = window.setTimeout(() => setStatus((s) => (s === 'ready' ? s : 'error')), LOAD_TIMEOUT_MS)
    return () => window.clearTimeout(id)
    // status bilerek dışarıda: yalnızca iframe yeniden kurulunca süre baştan başlar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showFrame, attempt])

  // /onboard/harita sayfası resmî haritanın yüklendiğini ya da yüklenemediğini bildirir.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!frameRef.current || e.source !== frameRef.current.contentWindow) return
      const d = e.data as { source?: unknown; type?: unknown } | null
      if (!d || d.source !== 'poseidon-vesselfinder') return
      if (d.type === 'ready') setStatus('ready')
      else if (d.type === 'error') setStatus((s) => (s === 'ready' ? s : 'error'))
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const retry = () => {
    setStatus('idle')
    setAttempt((a) => a + 1)
  }

  // Tam ekran: destekleyen tarayıcıda gerçek tam ekran, iPhone gibi desteklemeyenlerde ekranı
  // kaplayan katman. İkisinde de iframe aynı kalır, harita yeniden yüklenmez.
  const enterFull = () => {
    setFull(true)
    setActive(true)
    track('vessel:fullscreen')
    const el = boxRef.current
    if (el && document.fullscreenEnabled && typeof el.requestFullscreen === 'function') {
      el.requestFullscreen()
        .then(() => {
          nativeFull.current = true
        })
        .catch(() => {})
    }
  }

  const exitFull = useCallback(() => {
    nativeFull.current = false
    setFull(false)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }, [])

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement && nativeFull.current) {
        nativeFull.current = false
        setFull(false)
      }
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    if (!full) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exitFull()
    }
    window.addEventListener('keydown', onKey)
    const fullBtn = fullBtnRef.current
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      fullBtn?.focus()
    }
  }, [full, exitFull])

  const ready = status === 'ready'
  const problem = status === 'error' || (!online && !ready)

  return (
    <div
      ref={boxRef}
      className={
        full
          ? 'fixed inset-0 z-[60] flex flex-col bg-[#0b2545] pb-[env(safe-area-inset-bottom)]'
          : 'overflow-hidden rounded-lg border border-[#e4e8ee] bg-white'
      }
      role={full ? 'dialog' : undefined}
      aria-modal={full ? true : undefined}
      aria-label={full ? t.whereAreWe : undefined}
    >
      {full && (
        <div className="flex items-center justify-between gap-3 px-4 pb-2.5 pt-[max(env(safe-area-inset-top),12px)] text-white">
          <div className="min-w-0">
            <p className="truncate text-[16px] font-extrabold uppercase tracking-wide">{t.whereAreWe}</p>
            <p className="truncate text-[12.5px] text-white/70">{vessel.name}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              ref={closeRef}
              type="button"
              onClick={exitFull}
              aria-label={t.vesselClose}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white"
              style={{ color: NAVY }}
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      )}

      <div className={`relative ${full ? 'min-h-0 flex-1' : ''}`} style={full ? undefined : { height: VESSEL_MAP_HEIGHT }}>
        {showFrame && (
          <iframe
            key={attempt}
            ref={frameRef}
            src={VESSEL_MAP_EMBED_PATH}
            title={t.vesselFrameTitle}
            className={`absolute inset-0 h-full w-full border-0 transition-opacity duration-300 ${ready ? 'opacity-100' : 'opacity-0'}`}
            data-testid="vessel-map-frame"
          />
        )}

        {!ready && status !== 'error' && online && <MapSkeleton label={t.vesselLoading} />}

        {status === 'error' && (
          <Problem icon={<TriangleAlert className="h-6 w-6" aria-hidden />} title={t.vesselErrorTitle} body={t.vesselErrorBody} testId="vessel-map-error">
            <button type="button" onClick={retry} className={`${BTN_OUTLINE} h-11 px-4`}>
              <RotateCw className="h-4 w-4" aria-hidden />
              {t.vesselRetry}
            </button>
            <OpenLink vessel={vessel} label={t.vesselOpen} className={`${BTN_PRIMARY} h-11 px-4`} />
          </Problem>
        )}

        {!online && !ready && status !== 'error' && (
          <Problem icon={<WifiOff className="h-6 w-6" aria-hidden />} title={t.vesselOfflineTitle} body={t.vesselOfflineBody} testId="vessel-map-offline">
            <OpenLink vessel={vessel} label={t.vesselOpen} className={`${BTN_PRIMARY} h-11 px-4`} />
          </Problem>
        )}

        {!online && ready && (
          <div className="absolute inset-x-3 top-3 flex items-center gap-2 rounded-lg border-l-4 border-amber-500 bg-white px-3.5 py-2.5 text-[13.5px]" role="status" data-testid="vessel-map-offline-banner">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
            <span className="min-w-0 flex-1" style={{ color: INK }}>{t.vesselOfflineLoaded}</span>
          </div>
        )}

        {!full && ready && !active && (
          <button type="button" onClick={() => setActive(true)} className="absolute inset-0 flex items-end justify-center pb-4" aria-label={t.vesselTapToUse}>
            <span className="pointer-events-none inline-flex items-center gap-1.5 rounded-lg bg-[#0b2545]/85 px-3.5 py-2 text-[13px] font-semibold text-white">
              <Hand className="h-4 w-4" aria-hidden />
              {t.vesselTapToUse}
            </span>
          </button>
        )}
      </div>

      {/* Hata / bağlantı yok panelleri kendi düğmelerini taşır; aynı bağlantı iki kez gösterilmez. */}
      {!full && !problem && (
        <div className="grid grid-cols-2 gap-2 border-t border-[#e4e8ee] p-3">
          <button ref={fullBtnRef} type="button" onClick={enterFull} disabled={!ready} className={`${BTN_OUTLINE} h-12 px-3`}>
            <Maximize2 className="h-[18px] w-[18px]" aria-hidden />
            {t.vesselFullscreen}
          </button>
          <OpenLink vessel={vessel} label={t.vesselOpen} className={`${BTN_PRIMARY} h-12 whitespace-nowrap px-3`} />
        </div>
      )}
    </div>
  )
}

function MapSkeleton({ label }: { label: string }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#e6edf5]" aria-busy="true" role="status" data-testid="vessel-map-skeleton">
      <div className="absolute inset-0 animate-pulse motion-reduce:animate-none">
        <div className="absolute left-[8%] top-[12%] h-24 w-40 rounded-[40%] bg-[#d3dde9]" />
        <div className="absolute right-[6%] top-[30%] h-32 w-28 rounded-[45%] bg-[#d3dde9]" />
        <div className="absolute bottom-[14%] left-[22%] h-20 w-48 rounded-[50%] bg-[#d3dde9]" />
        <div className="absolute right-4 top-4 h-20 w-9 rounded-lg bg-white/70" />
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="inline-flex items-center gap-2 rounded-lg bg-white/90 px-4 py-2 text-[13.5px] font-medium" style={{ color: MUTED }}>
          <Ship className="h-4 w-4" aria-hidden />
          {label}
        </span>
      </div>
    </div>
  )
}

function Problem({ icon, title, body, children, testId }: { icon: React.ReactNode; title: string; body: string; children: React.ReactNode; testId: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#f3f6fa] px-6 text-center" role="alert" data-testid={testId}>
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white" style={{ color: NAVY }}>
        {icon}
      </span>
      <p className="mt-3 text-[16.5px] font-bold" style={{ color: INK }}>{title}</p>
      <p className="mt-1 max-w-xs text-[14.5px] leading-relaxed" style={{ color: MUTED }}>{body}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  )
}
