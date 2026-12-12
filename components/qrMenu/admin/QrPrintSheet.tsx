'use client'

import { Loader2, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Alert, SiteLogo, ui } from '@/components/staff/staffUi'
import { QR_LOCATION_KIND_LABELS } from '@/lib/qrMenu/config'
import type { QrLocation } from '@/lib/qrMenu/types'

/**
 * A4 baskı sayfası: her konum için bir kart (logo, konum adı, QR, kısa adres).
 * ?ids=a,b,c ile seçilenler; boşsa tüm aktif konumlar. Kartlar sayfa arasında bölünmez.
 */
export default function QrPrintSheet() {
  const [locations, setLocations] = useState<QrLocation[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [host, setHost] = useState('')
  const [loaded, setLoaded] = useState(0)

  useEffect(() => {
    setHost(window.location.host)
    const ids = new Set((new URLSearchParams(window.location.search).get('ids') || '').split(',').filter(Boolean))
    fetch('/api/admin/qr-menu/locations', { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || 'Konumlar alınamadı.')
        const all: QrLocation[] = data.locations ?? []
        setLocations(ids.size ? all.filter((l) => ids.has(l.id)) : all.filter((l) => l.isActive))
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  const ready = locations != null && loaded >= locations.length

  return (
    <div className="qr-print mx-auto max-w-[210mm] px-4 py-6 print:max-w-none print:p-0">
      <style>{`@page { size: A4; margin: 10mm; } @media print { .admin-shell { display: block !important; } }`}</style>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className={ui.h1}>QR kartları</h1>
          <p className="mt-1 text-sm text-[#646b75]">
            {locations ? `${locations.length} konum` : 'Yükleniyor…'} · A4, sayfa başına 6 kart. Yazdırırken “Arka plan grafikleri” açık olsun.
          </p>
        </div>
        <button type="button" className={ui.btnPrimary} onClick={() => window.print()} disabled={!ready}>
          {ready ? <Printer className="h-4 w-4" /> : <Loader2 className="h-4 w-4 animate-spin" />} Yazdır
        </button>
      </div>
      {error && <Alert>{error}</Alert>}
      {locations && locations.length === 0 && <p className="text-[#646b75]">Yazdırılacak konum yok.</p>}
      <div className="grid grid-cols-2 gap-4 print:gap-[5mm]">
        {locations?.map((l) => (
          <article
            key={l.id}
            className="flex break-inside-avoid flex-col items-center rounded-xl border border-[#d4d8dd] px-5 pb-4 pt-5 text-center print:h-[84mm] print:justify-center print:py-0"
          >
            <SiteLogo className="h-7" />
            <p className="mt-3 text-[11px] font-medium text-[#646b75]">
              {[l.section, l.deck, QR_LOCATION_KIND_LABELS[l.kind]].filter(Boolean).join(' · ')}
            </p>
            <p className="text-[20px] font-semibold leading-tight text-[#16191d]">{l.label}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/admin/qr-menu/locations/${l.id}/qr?format=svg&inline=1`}
              alt={`${l.section} – ${l.label} QR`}
              className="mt-2 h-[44mm] w-[44mm]"
              onLoad={() => setLoaded((n) => n + 1)}
              onError={() => setLoaded((n) => n + 1)}
            />
            <p className="mt-2 text-[13px] font-semibold text-[#16191d]">Menü ve sipariş için okutun</p>
            <p className="text-[12px] text-[#646b75]">Scan for menu &amp; ordering</p>
            <p className="mt-1 text-[10px] tabular-nums text-[#8a919a]">
              {host}/q/{l.code}
            </p>
          </article>
        ))}
      </div>
    </div>
  )
}
