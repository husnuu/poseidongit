'use client'

import { ArrowUpRight, Loader2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Alert, PageHeader, Section, Segmented, formatTime, ui } from '@/components/staff/staffUi'
import type { QrStation } from '@/lib/qrMenu/config'
import type { QrMenuSettings } from '@/lib/qrMenu/types'
import StockList from '../ops/StockList'

type Category = { key: string; label: string; station: QrStation; itemCount: number }

export default function AdminQrSettings() {
  const [settings, setSettings] = useState<QrMenuSettings | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [error, setError] = useState<string | null>(null)
  const [setupRequired, setSetupRequired] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [stationMap, setStationMap] = useState<Record<string, QrStation>>({})
  const [saving, setSaving] = useState<null | 'open' | 'message' | 'stations'>(null)

  const apply = (data: { settings: QrMenuSettings; categories: Category[] }) => {
    setSettings(data.settings)
    setCategories(data.categories)
    setMessage(data.settings.closedMessage ?? '')
    setStationMap(Object.fromEntries(data.categories.map((c) => [c.key, c.station])))
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/qr-menu/settings', { credentials: 'include', cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setSetupRequired(!!data.setupRequired)
        setError(data.error || 'Ayarlar alınamadı.')
        return
      }
      setError(null)
      apply(data)
    } catch {
      setError('Bağlantı hatası.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const save = async (patch: Record<string, unknown>, which: 'open' | 'message' | 'stations', okText: string) => {
    setSaving(which)
    setNotice(null)
    try {
      const res = await fetch('/api/admin/qr-menu/settings', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Kaydedilemedi.')
        return
      }
      apply(data)
      setNotice(okText)
    } catch {
      setError('Bağlantı hatası.')
    } finally {
      setSaving(null)
    }
  }

  const stationsDirty = categories.some((c) => stationMap[c.key] !== c.station)

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Stok ve ayarlar"
        subtitle="QR menüden sipariş alımı, tükenen ürünler ve siparişlerin hangi istasyonda hazırlanacağı."
        right={
          <a href="/studio" target="_blank" rel="noopener noreferrer" className={ui.btnGhost}>
            Ürün, fiyat ve görseller (Studio) <ArrowUpRight className="h-4 w-4" />
          </a>
        }
      />

      {setupRequired && (
        <Alert tone="warn">
          <p className="font-medium">Kurulum gerekli</p>
          <p className="mt-0.5">
            Supabase SQL Editor’de <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">docs/supabase-qr-menu.sql</code> dosyasını bir kez çalıştırın.
          </p>
        </Alert>
      )}
      {error && !setupRequired && <Alert>{error}</Alert>}
      {notice && <Alert tone="info">{notice}</Alert>}

      {settings && (
        <Section first title="Online sipariş alımı">
          <div className="flex flex-wrap items-center gap-4">
            <Segmented<'open' | 'closed'>
              className="w-64"
              value={settings.orderingEnabled ? 'open' : 'closed'}
              onChange={(v) =>
                save({ orderingEnabled: v === 'open' }, 'open', v === 'open' ? 'Online sipariş alımı açıldı.' : 'Online sipariş alımı tüm konumlarda kapatıldı. Menü görüntülenmeye devam eder.')
              }
              options={[
                { value: 'open', label: 'Açık' },
                { value: 'closed', label: 'Kapalı' },
              ]}
            />
            {saving === 'open' && <Loader2 className="h-4 w-4 animate-spin text-[#646b75]" />}
            <p className="text-[14px] text-[#646b75]">
              {settings.orderingEnabled ? 'Müşteriler QR menüden sipariş verebilir.' : 'Tüm konumlarda kapalı: menü görünür, sipariş verilemez.'}
              {settings.updatedBy && (
                <span className="block text-[13px] text-[#8a919a]">
                  Son değişiklik: {settings.updatedBy}
                  {settings.updatedAt ? `, ${new Date(settings.updatedAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' })} ${formatTime(settings.updatedAt)}` : ''}
                </span>
              )}
            </p>
          </div>
          <form
            className="mt-5 flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              void save({ closedMessage: message }, 'message', 'Kapalı mesajı kaydedildi.')
            }}
          >
            <label className="min-w-[280px] flex-1">
              <span className={ui.label}>Kapalıyken müşteriye gösterilecek mesaj (isteğe bağlı)</span>
              <input className={ui.input} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={200} placeholder="Örn. Tekne limana dönüyor, siparişler bara verilebilir." />
            </label>
            <button type="submit" disabled={saving !== null || message === (settings.closedMessage ?? '')} className={ui.btnSecondary}>
              Kaydet
            </button>
          </form>
          <p className="mt-3 text-[13px] text-[#646b75]">Tek tek konumları (ör. yalnızca bir loca) “Konumlar ve QR kodlar” sayfasından siparişe kapatabilirsiniz.</p>
        </Section>
      )}

      <Section title="Stok" aside="Bar ve mutfak ekibi de kendi ekranından kapatabilir">
        <p className="mb-4 text-[14px] text-[#646b75]">
          Tükenen ürünü “Tükendi” yapın: QR menüde tükendi görünür ve sepete eklenemez. Studio’daki “Stokta var” işareti kapalı ürünler burada açılamaz.
        </p>
        <StockList showStation />
      </Section>

      {categories.length > 0 && (
        <Section title="Hazırlama istasyonları">
          <p className="mb-4 text-[14px] text-[#646b75]">
            Hangi kategori bar ekranına, hangisi mutfak ekranına düşsün. Hem bar hem mutfak ürünü içeren sipariş iki ekrana ayrı ayrı düşer; servis ekranında tek sipariş olarak
            görünür ve iki taraf da hazır olunca “Teslime hazır” olur. Değişiklik yeni siparişlere uygulanır.
          </p>
          <table className="w-full max-w-2xl text-[14px]">
            <thead className="border-b border-[#e9ebee]">
              <tr>
                <th className={ui.th}>Kategori</th>
                <th className={`${ui.th} ${ui.num}`}>Ürün</th>
                <th className={ui.th}>İstasyon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f2]">
              {categories.map((c) => (
                <tr key={c.key}>
                  <td className={ui.td}>{c.label}</td>
                  <td className={`${ui.td} ${ui.num} text-[#646b75]`}>{c.itemCount}</td>
                  <td className={`${ui.td} w-56`}>
                    <Segmented<QrStation>
                      size="sm"
                      value={stationMap[c.key] ?? 'bar'}
                      onChange={(v) => setStationMap((m) => ({ ...m, [c.key]: v }))}
                      options={[
                        { value: 'bar', label: 'Bar' },
                        { value: 'kitchen', label: 'Mutfak' },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" disabled={!stationsDirty || saving !== null} onClick={() => save({ stationMap }, 'stations', 'İstasyonlar kaydedildi.')} className={`${ui.btnPrimary} mt-4`}>
            {saving === 'stations' && <Loader2 className="h-4 w-4 animate-spin" />} Kaydet
          </button>
        </Section>
      )}
    </div>
  )
}
