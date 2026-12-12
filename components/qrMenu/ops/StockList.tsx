'use client'

import { Loader2, Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, formatTL, ui } from '@/components/staff/staffUi'
import { QR_STATION_LABELS, categoryLabel, type QrStation } from '@/lib/qrMenu/config'
import { normalizeMenuText } from '@/lib/menu/menuText'

type StockItem = {
  id: string
  title: string
  category: string
  price: number
  station: QrStation
  studioInStock: boolean
  soldOut: boolean
}

/**
 * Ürünü anında satışa kapat / aç. Kapatılan ürün açık QR menülerde en geç bir dakika içinde
 * (yeni açılan menülerde hemen) "Tükendi" görünür, sepete eklenemez.
 */
export default function StockList({ showStation = false }: { showStation?: boolean }) {
  const [items, setItems] = useState<StockItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [onlyOut, setOnlyOut] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/qr-menu/ops/stock', { cache: 'no-store', credentials: 'include' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Ürünler alınamadı.')
        return
      }
      setItems(data.items)
      setError(null)
    } catch {
      setError('Bağlantı yok. Yeniden deneyin.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const toggle = async (item: StockItem) => {
    setBusy(item.id)
    setError(null)
    try {
      const res = await fetch('/api/qr-menu/ops/stock', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: item.id, soldOut: !item.soldOut }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Kaydedilemedi.')
        return
      }
      setItems((list) => list?.map((x) => (x.id === item.id ? { ...x, soldOut: !item.soldOut } : x)) ?? null)
    } catch {
      setError('Bağlantı yok. Değişiklik kaydedilmedi, yeniden deneyin.')
    } finally {
      setBusy(null)
    }
  }

  const groups = useMemo(() => {
    const needle = normalizeMenuText(query.trim())
    const filtered = (items ?? []).filter(
      (i) => (!needle || normalizeMenuText(i.title).includes(needle)) && (!onlyOut || i.soldOut || !i.studioInStock),
    )
    const map = new Map<string, StockItem[]>()
    for (const i of filtered) map.set(i.category, [...(map.get(i.category) ?? []), i])
    return Array.from(map.entries())
  }, [items, query, onlyOut])

  const outCount = (items ?? []).filter((i) => i.soldOut).length

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a919a]" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ürün ara" className={`${ui.input} pl-9`} aria-label="Ürün ara" />
        </div>
        <label className="inline-flex items-center gap-2 text-[14px] text-[#3b4149]">
          <input type="checkbox" checked={onlyOut} onChange={(e) => setOnlyOut(e.target.checked)} className="h-4 w-4 accent-[#2168b8]" />
          Yalnızca tükenenler {outCount > 0 && <span className="tabular-nums text-[#646b75]">({outCount})</span>}
        </label>
      </div>

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {!items && !error && (
        <p className="mt-6 flex items-center gap-2 text-sm text-[#646b75]">
          <Loader2 className="h-4 w-4 animate-spin" /> Ürünler yükleniyor…
        </p>
      )}

      {groups.map(([cat, list]) => (
        <section key={cat} className="mt-6">
          <h3 className="mb-1 text-[13px] font-medium text-[#646b75]">{categoryLabel(cat)}</h3>
          <ul className="border-t border-[#e9ebee]">
            {list.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-4 border-b border-[#e9ebee] py-2.5">
                <div className="min-w-0">
                  <p className={`text-[15px] font-medium ${i.soldOut || !i.studioInStock ? 'text-[#8a919a]' : 'text-[#16191d]'}`}>{i.title}</p>
                  <p className="text-[13px] tabular-nums text-[#8a919a]">
                    {formatTL(i.price)}
                    {showStation && ` · ${QR_STATION_LABELS[i.station]}`}
                  </p>
                </div>
                {!i.studioInStock ? (
                  <span className="shrink-0 text-[13px] text-[#8a919a]">Studio’da stok dışı</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggle(i)}
                    disabled={busy === i.id}
                    aria-pressed={i.soldOut}
                    className={`inline-flex h-10 min-w-[120px] shrink-0 items-center justify-center gap-1.5 rounded-md text-[14px] font-semibold transition-colors disabled:opacity-60 ${
                      i.soldOut ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200' : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                    }`}
                  >
                    {busy === i.id && <Loader2 className="h-4 w-4 animate-spin" />}
                    {i.soldOut ? 'Tükendi' : 'Satışta'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {items && groups.length === 0 && <p className="mt-6 text-sm text-[#646b75]">Ürün yok.</p>}
    </div>
  )
}
