'use client'

import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Alert, PageHeader, Section, StatusDot, ui } from '@/components/staff/staffUi'
import { CTA_KEYS, CTA_LABELS, GUIDE_ICONS, PHASE_KEYS, PHASE_LABELS } from '@/lib/onboard/config'
import { getMenuPageUi } from '@/lib/i18n/menuPageUi'
import type { GuideItem, L10n, OnboardContent, PhaseContent, PhaseKey, Promo, ReviewLinks, VesselInfo, WifiInfo } from '@/lib/onboard/types'
import { L10nInput, SetupAlert, Toggle, adminFetch, fmtDateTime, useAdminData, inputFixed } from './adminShared'

type Section = 'wifi' | 'links' | 'phase_content' | 'promos' | 'guide' | 'emergency' | 'vessel_map'
type Payload = {
  setupMissing: boolean
  content: OnboardContent
  saved: Partial<Record<Section, unknown>>
  updatedAt: string | null
  updatedBy: string | null
  sanity: { reviewsUrl: string | null }
}

const MENU_CATEGORIES = getMenuPageUi('tr').categories
const GUIDE_ICON_LABELS: Record<string, string> = {
  bar: 'Bar',
  wc: 'Tuvalet',
  changing: 'Soyunma kabini',
  shower: 'Duş',
  shade: 'Gölgelik',
  sun: 'Güneşlenme',
  eco: 'Eco',
  premium: 'Premium',
  first: 'First Class',
  safety: 'Güvenlik',
  charging: 'Şarj',
  platform: 'Yüzme platformu',
  info: 'Bilgi',
}
const PROMO_LABELS: Record<Promo['key'], string> = { yacht: 'Özel yat kiralama (Çeşme Yachting)', sunset: 'Gün batımı turları', upgrade: 'Premium / First Class yükseltme', campaign: 'Kampanya' }

export default function AdminOnboardContent() {
  const s = useAdminData<Payload>('/api/admin/onboard/settings')
  const [notice, setNotice] = useState<string | null>(null)

  const save = async (section: Section, value: unknown, okText: string): Promise<boolean> => {
    const r = await adminFetch<Payload>('/api/admin/onboard/settings', { method: 'PATCH', body: { section, value } })
    if (!r.ok) {
      s.setError(r.error)
      setNotice(null)
      return false
    }
    s.setError(null)
    s.setData(r.data)
    setNotice(okText)
    return true
  }

  const d = s.data
  const disabled = !!d?.setupMissing
  const common = (section: Section) => ({
    custom: !!d?.saved[section],
    disabled,
    onSave: (v: unknown) => save(section, v, 'Kaydedildi. Açık portallar sayfa yenilenince güncellenir.'),
    onReset: () => save(section, null, 'Varsayılana döndürüldü.'),
  })

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Portal içeriği"
        subtitle={
          <>
            Wi-Fi, değerlendirme bağlantıları, canlı tekne haritası, saate göre içerik, tanıtım kartları ve tekne rehberi.
            {d?.updatedBy && <span className="text-[#8a919a]"> Son değişiklik: {d.updatedBy}, {fmtDateTime(d.updatedAt)}.</span>}
          </>
        }
      />
      <SetupAlert show={disabled || s.setupRequired} />
      {s.error && !s.setupRequired && <Alert>{s.error}</Alert>}
      {notice && <Alert tone="info">{notice}</Alert>}
      {!d && !s.error && <p className="flex items-center gap-2 text-[#646b75]"><Loader2 className="h-4 w-4 animate-spin" /> Yükleniyor…</p>}

      {d && (
        <>
          <WifiEditor key={`w${d.updatedAt}`} initial={d.content.wifi} {...common('wifi')} first />
          <LinksEditor key={`l${d.updatedAt}`} initial={d.content.links} siteGoogle={d.sanity.reviewsUrl} {...common('links')} />
          <VesselMapEditor key={`v${d.updatedAt}`} initial={d.content.vessel} {...common('vessel_map')} />
          <PhaseEditor key={`p${d.updatedAt}`} initial={d.content.phases} {...common('phase_content')} />
          <PromoEditor key={`r${d.updatedAt}`} initial={d.content.promos} {...common('promos')} />
          <GuideEditor key={`g${d.updatedAt}`} initial={d.content.guide} {...common('guide')} />
          <EmergencyEditor key={`e${d.updatedAt}`} initial={d.content.emergency} {...common('emergency')} />
        </>
      )}
    </div>
  )
}

type EditorProps<T> = { initial: T; custom: boolean; disabled: boolean; onSave: (v: unknown) => Promise<boolean>; onReset: () => Promise<boolean>; first?: boolean }

function Actions({ busy, onSave, onReset, custom, disabled }: { busy: boolean; onSave: () => void; onReset: () => void; custom: boolean; disabled: boolean }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      <button type="button" className={ui.btnPrimary} onClick={onSave} disabled={busy || disabled}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Kaydet
      </button>
      {custom && (
        <button type="button" className={ui.btnGhost} onClick={onReset} disabled={busy || disabled}>
          Varsayılana döndür
        </button>
      )}
    </div>
  )
}

function useBusy() {
  const [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}

function SourceDot({ custom }: { custom: boolean }) {
  return custom ? <StatusDot tone="warn">Düzenlendi</StatusDot> : <StatusDot tone="muted">Varsayılan</StatusDot>
}

// ─── Wi-Fi ───────────────────────────────────────────────────────────────────

function WifiEditor({ initial, custom, disabled, onSave, onReset, first }: EditorProps<WifiInfo | null>) {
  const [w, setW] = useState<WifiInfo>(initial ?? { enabled: true, ssid: '', password: '', note: { tr: '', en: '' } })
  const { busy, run } = useBusy()
  return (
    <Section first={first} title="Wi-Fi" aside={<SourceDot custom={custom} />}>
      <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <label>
          <span className={ui.label}>Ağ adı (SSID)</span>
          <input className={ui.input} value={w.ssid} maxLength={64} onChange={(e) => setW({ ...w, ssid: e.target.value })} />
        </label>
        <label>
          <span className={ui.label}>Şifre</span>
          <input className={`${ui.input} font-mono`} value={w.password} maxLength={64} onChange={(e) => setW({ ...w, password: e.target.value })} />
        </label>
      </div>
      <div className="mt-4">
        <L10nInput label="Not (isteğe bağlı)" value={w.note} onChange={(note) => setW({ ...w, note })} maxLength={200} placeholder={{ tr: 'Örn. Açık denizde bağlantı zayıflayabilir.', en: '' }} />
      </div>
      <div className="mt-4">
        <Toggle checked={w.enabled} onChange={(enabled) => setW({ ...w, enabled })} label="Portalda göster" />
      </div>
      {!initial && <p className="mt-2 text-[13px] text-[#646b75]">Kaydedilene kadar portalda “Wi-Fi bilgisi için ekibimize danışın” yazar.</p>}
      <Actions busy={busy} custom={custom} disabled={disabled || !w.ssid.trim()} onSave={() => run(() => onSave(w))} onReset={() => run(onReset)} />
    </Section>
  )
}

// ─── Canlı tekne haritası (VesselFinder) ─────────────────────────────────────

function VesselMapEditor({ initial, custom, disabled, onSave, onReset }: EditorProps<VesselInfo>) {
  const [embed, setEmbed] = useState(initial.embed)
  const { busy, run } = useBusy()
  return (
    <Section
      title="Canlı tekne haritası"
      aside={initial.embed ? <StatusDot tone="good">Harita portalda</StatusDot> : <StatusDot tone="muted">Yalnızca bağlantı</StatusDot>}
    >
      <p className="mb-4 max-w-3xl text-[14px] text-[#646b75]">
        Ana ekrandaki “Denizde Neredeyiz?” bölümü. {initial.name} (MMSI {initial.mmsi}) VesselFinder’ın resmî haritasıyla gösterilir; konum, hız ve rota
        yalnızca VesselFinder’dan gelir, portal bunları üretmez.
      </p>
      <Toggle checked={embed} onChange={setEmbed} label="Haritayı portalın içinde göster" disabled={disabled} />
      <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-[#646b75]">
        VesselFinder’ın kullanım koşullarında ücretsiz erişim ticari kullanım ve üçüncü kişilere sunma hakkı vermez; yazılı izin gerekir. İzni aldıktan
        sonra açın. Kapalıyken misafirler haritanın yerine “VesselFinder’da görüntüle” bağlantısını görür.
      </p>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
        <a href={initial.profileUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
          VesselFinder’da gemi profili
        </a>
        <a href="https://www.vesselfinder.com/terms" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
          Kullanım koşulları
        </a>
        <a href="https://www.vesselfinder.com/contact" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
          İzin için iletişim
        </a>
      </p>
      <Actions busy={busy} custom={custom} disabled={disabled || embed === initial.embed} onSave={() => run(() => onSave({ embed }))} onReset={() => run(onReset)} />
    </Section>
  )
}

// ─── Değerlendirme bağlantıları ──────────────────────────────────────────────

function LinksEditor({ initial, custom, disabled, onSave, onReset, siteGoogle }: EditorProps<ReviewLinks> & { siteGoogle: string | null }) {
  const [l, setL] = useState({ google: initial.google ?? '', tripadvisor: initial.tripadvisor ?? '' })
  const { busy, run } = useBusy()
  return (
    <Section title="Değerlendirme bağlantıları" aside={<SourceDot custom={custom} />}>
      <p className="mb-4 max-w-3xl text-[14px] text-[#646b75]">
        Turun sonunda ve “Deneyiminizi değerlendirin” bölümünde, verdiği puandan bağımsız olarak her misafire aynı bağlantılar gösterilir.
        {siteGoogle && ' Google bağlantısı varsayılan olarak sitedeki tur sayfasının yorum bağlantısıdır.'}
      </p>
      <div className="grid max-w-3xl gap-4">
        <label>
          <span className={ui.label}>Google yorum bağlantısı</span>
          <input className={ui.input} value={l.google} placeholder="https://…" onChange={(e) => setL({ ...l, google: e.target.value })} />
        </label>
        <label>
          <span className={ui.label}>Tripadvisor yorum bağlantısı</span>
          <input className={ui.input} value={l.tripadvisor} placeholder="https://www.tripadvisor.com/…" onChange={(e) => setL({ ...l, tripadvisor: e.target.value })} />
        </label>
      </div>
      <Actions busy={busy} custom={custom} disabled={disabled} onSave={() => run(() => onSave(l))} onReset={() => run(onReset)} />
    </Section>
  )
}

// ─── Saate göre içerik ───────────────────────────────────────────────────────

function PhaseEditor({ initial, custom, disabled, onSave, onReset }: EditorProps<Record<PhaseKey, PhaseContent>>) {
  const [p, setP] = useState(initial)
  const [open, setOpen] = useState<PhaseKey>('boarding')
  const { busy, run } = useBusy()
  const cur = p[open]
  const set = (patch: Partial<PhaseContent>) => setP({ ...p, [open]: { ...cur, ...patch } })
  const toggleIn = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  return (
    <Section title="Saate göre içerik" aside={<SourceDot custom={custom} />}>
      <p className="mb-4 max-w-3xl text-[14px] text-[#646b75]">
        Ana ekrandaki başlık, metin, düğmeler ve öne çıkan menü kategorileri turun o anki evresine göre değişir. Evre, o günün programına ve İstanbul saatine göre hesaplanır.
      </p>
      <div className="flex flex-wrap gap-1.5" role="tablist">
        {PHASE_KEYS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={k === open}
            onClick={() => setOpen(k)}
            className={`h-9 rounded-md px-3 text-[13.5px] font-medium ${k === open ? 'bg-[#16191d] text-white' : 'bg-[#eef0f3] text-[#3b4149] hover:bg-[#e3e6ea]'}`}
          >
            {PHASE_LABELS[k]}
          </button>
        ))}
      </div>
      <div className="mt-5 space-y-4">
        <L10nInput label="Başlık" value={cur.title} onChange={(title) => set({ title })} maxLength={80} />
        <L10nInput label="Metin" value={cur.body} onChange={(body) => set({ body })} multiline maxLength={400} />
        <div>
          <span className={ui.label}>Düğmeler (ilk seçilen öne çıkar, en fazla 4)</span>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
            {CTA_KEYS.map((c) => (
              <label key={c} className="flex items-center gap-1.5">
                <input type="checkbox" className="accent-[#2168b8]" checked={cur.ctas.includes(c)} onChange={() => set({ ctas: toggleIn(cur.ctas, c).slice(0, 4) })} />
                {CTA_LABELS[c].tr}
              </label>
            ))}
          </div>
        </div>
        <div>
          <span className={ui.label}>Öne çıkan menü kategorileri (konum QR’ında, sipariş açıkken)</span>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
            {Object.entries(MENU_CATEGORIES).map(([k, label]) => (
              <label key={k} className="flex items-center gap-1.5">
                <input type="checkbox" className="accent-[#2168b8]" checked={cur.menuCategories.includes(k)} onChange={() => set({ menuCategories: toggleIn(cur.menuCategories, k).slice(0, 6) })} />
                {label}
              </label>
            ))}
          </div>
        </div>
      </div>
      <Actions busy={busy} custom={custom} disabled={disabled} onSave={() => run(() => onSave(p))} onReset={() => run(onReset)} />
    </Section>
  )
}

// ─── Tanıtım kartları ────────────────────────────────────────────────────────

function PromoEditor({ initial, custom, disabled, onSave, onReset }: EditorProps<Promo[]>) {
  const [list, setList] = useState(initial)
  const { busy, run } = useBusy()
  const set = (key: Promo['key'], patch: Partial<Promo>) => setList(list.map((p) => (p.key === key ? { ...p, ...patch } : p)))
  return (
    <Section title="Tanıtım kartları" aside={<SourceDot custom={custom} />}>
      <p className="mb-4 max-w-3xl text-[14px] text-[#646b75]">
        Ana ekranın altında kaydırılabilir kartlar olarak görünür; açılır pencere yoktur. Yükseltme kartı, misafiri concierge’den ekibe sormaya yönlendirir (yalnızca müsaitlik varsa).
      </p>
      <div className="divide-y divide-[#eef0f2] border-y border-[#e9ebee]">
        {list.map((p) => (
          <details key={p.key} className="py-3">
            <summary className="flex cursor-pointer items-center justify-between gap-3">
              <span className="text-[15px] font-medium">{PROMO_LABELS[p.key]}</span>
              {p.enabled ? <StatusDot tone="good">Açık</StatusDot> : <StatusDot tone="muted">Kapalı</StatusDot>}
            </summary>
            <div className="mt-4 space-y-4">
              <Toggle checked={p.enabled} onChange={(enabled) => set(p.key, { enabled })} label="Portalda göster" />
              <L10nInput label="Başlık" value={p.title} onChange={(title) => set(p.key, { title })} maxLength={90} />
              <L10nInput label="Metin" value={p.body} onChange={(body) => set(p.key, { body })} multiline maxLength={240} />
              <L10nInput label="Düğme" value={p.cta} onChange={(cta) => set(p.key, { cta })} maxLength={40} />
              {p.key !== 'upgrade' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label>
                    <span className={ui.label}>Bağlantı (site içi yol ya da https adresi)</span>
                    <input className={ui.input} value={p.href ?? ''} onChange={(e) => set(p.key, { href: e.target.value })} placeholder="/yat-kiralama" />
                  </label>
                  <label>
                    <span className={ui.label}>Görsel adresi (Sanity CDN)</span>
                    <input className={ui.input} value={p.imageUrl ?? ''} onChange={(e) => set(p.key, { imageUrl: e.target.value || null })} placeholder="https://cdn.sanity.io/images/…" />
                  </label>
                </div>
              )}
              {p.key === 'campaign' && <p className="text-[13px] text-[#646b75]">Kampanya kartı metni boşken gösterilmez.</p>}
            </div>
          </details>
        ))}
      </div>
      <Actions busy={busy} custom={custom} disabled={disabled} onSave={() => run(() => onSave(list))} onReset={() => run(onReset)} />
    </Section>
  )
}

// ─── Tekne rehberi ───────────────────────────────────────────────────────────

function GuideEditor({ initial, custom, disabled, onSave, onReset }: EditorProps<GuideItem[]>) {
  const [items, setItems] = useState(initial)
  const { busy, run } = useBusy()
  const set = (i: number, patch: Partial<GuideItem>) => setItems(items.map((g, j) => (j === i ? { ...g, ...patch } : g)))
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    setItems(next)
  }
  const empty: L10n = { tr: '', en: '' }
  return (
    <Section title="Tekne rehberi" aside={<SourceDot custom={custom} />}>
      <p className="mb-4 max-w-3xl text-[14px] text-[#646b75]">
        Varsayılan maddeler yalnızca sitede yazan bilgilerden (tekne özellikleri, tur SSS’si, bilet sınıfları) oluşur. Şarj noktası ve yüzme platformu gibi sitede bilgisi
        olmayan maddeler kapalı gelir: teknedeki gerçek durumu yazıp açın. Açıklaması boş madde gösterilmez.
      </p>
      <div className="divide-y divide-[#eef0f2] border-y border-[#e9ebee]">
        {items.map((g, i) => (
          <details key={`${g.key}-${i}`} className="py-3" open={!g.enabled && !g.body.tr ? false : undefined}>
            <summary className="flex cursor-pointer items-center justify-between gap-3">
              <span className="min-w-0 truncate text-[15px] font-medium">
                {g.title.tr || 'Yeni madde'}
                {g.deck?.tr && <span className="font-normal text-[#8a919a]"> · {g.deck.tr}</span>}
              </span>
              {g.enabled && (g.body.tr || g.body.en) ? <StatusDot tone="good">Gösteriliyor</StatusDot> : <StatusDot tone="muted">Gizli</StatusDot>}
            </summary>
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-4">
                <Toggle checked={g.enabled} onChange={(enabled) => set(i, { enabled })} label="Portalda göster" />
                <label className="flex items-center gap-2 text-[14px]">
                  Simge
                  <select className={`${inputFixed} h-9 w-44 px-2`} value={g.icon} onChange={(e) => set(i, { icon: e.target.value })}>
                    {GUIDE_ICONS.map((ic) => (
                      <option key={ic} value={ic}>
                        {GUIDE_ICON_LABELS[ic]}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="ml-auto flex">
                  <button type="button" className={ui.iconBtn} onClick={() => move(i, -1)} aria-label="Yukarı">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" className={ui.iconBtn} onClick={() => move(i, 1)} aria-label="Aşağı">
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button type="button" className={ui.iconBtn} onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Sil">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </span>
              </div>
              <L10nInput label="Başlık" value={g.title} onChange={(title) => set(i, { title })} maxLength={80} />
              <L10nInput label="Nerede (kat / bölüm)" value={g.deck ?? empty} onChange={(deck) => set(i, { deck: deck.tr || deck.en ? deck : null })} maxLength={40} />
              <L10nInput label="Açıklama / nasıl kullanılır" value={g.body} onChange={(body) => set(i, { body })} multiline maxLength={600} />
              {g.source && <p className="text-[12.5px] text-[#8a919a]">Kaynak: {g.source}</p>}
            </div>
          </details>
        ))}
      </div>
      <button
        type="button"
        className={`${ui.btnGhost} mt-2`}
        disabled={items.length >= 30}
        onClick={() => setItems([...items, { key: `g${Date.now().toString(36)}`, icon: 'info', title: { tr: '', en: '' }, body: { tr: '', en: '' }, deck: null, enabled: true, source: null }])}
      >
        <Plus className="h-4 w-4" /> Madde ekle
      </button>
      <Actions busy={busy} custom={custom} disabled={disabled} onSave={() => run(() => onSave(items))} onReset={() => run(onReset)} />
    </Section>
  )
}

// ─── Acil durum ──────────────────────────────────────────────────────────────

function EmergencyEditor({ initial, custom, disabled, onSave, onReset }: EditorProps<L10n>) {
  const [v, setV] = useState(initial)
  const { busy, run } = useBusy()
  return (
    <Section title="Acil durum metni" aside={<SourceDot custom={custom} />}>
      <p className="mb-4 max-w-3xl text-[14px] text-[#646b75]">Ekibi çağır ve yardım ekranlarında gösterilir. Acil durumlar dijital talep olarak alınmaz; misafir doğrudan mürettebata yönlendirilir.</p>
      <L10nInput label="Metin" value={v} onChange={setV} multiline maxLength={400} />
      <Actions busy={busy} custom={custom} disabled={disabled || !v.tr.trim()} onSave={() => run(() => onSave(v))} onReset={() => run(onReset)} />
    </Section>
  )
}
