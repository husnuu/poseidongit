'use client'

import { useMemo, useState } from 'react'
import { Alert, PageHeader, Section, Segmented, StatusDot, Stats, ui } from '@/components/staff/staffUi'
import { adminFetch, fmtDateTime, inputFixed, useAdminData } from '@/components/onboard/admin/adminShared'
import type { GooglePlaceLink, GooglePlaceStats, GuestReview, ReviewPhoto, ReviewRequest, ReviewSettings, ReviewStatus } from '@/lib/reviews/types'

type AdminPhoto = ReviewPhoto & { url: string; thumbUrl: string }
type AdminReview = Omit<GuestReview, 'photos'> & { photos: AdminPhoto[] }
type Payload = {
  days: number
  settings: ReviewSettings
  tours: { _id: string; title: string }[]
  googleConfigured: boolean
  translationConfigured: boolean
  cronConfigured: boolean
  emailConfigured: boolean
  google: GooglePlaceStats[]
  stats: { invited: number; opened: number; failed: number; reviews: number; published: number; pending: number; photos: number; average: number | null }
  reviews: AdminReview[]
  requests: Omit<ReviewRequest, 'token'>[]
}
type Filter = 'all' | 'pending' | 'published' | 'private' | 'hidden'
type SearchResult = { placeId: string; name: string | null; address: string | null; rating: number | null; reviewCount: number | null }

const STATUS_LABEL: Record<ReviewStatus, string> = {
  published: 'Sitede',
  pending: 'Onay bekliyor',
  private: 'Yalnızca ekip',
  hidden: 'Gizlendi',
}
const STATUS_TONE: Record<ReviewStatus, 'good' | 'warn' | 'muted' | 'bad'> = {
  published: 'good',
  pending: 'warn',
  private: 'muted',
  hidden: 'bad',
}
const LANG: Record<string, string> = { tr: 'TR', en: 'EN', de: 'DE', ru: 'RU' }

function dateOnly(d: string | null): string {
  if (!d) return '—'
  return new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

function Setup({ show }: { show: boolean }) {
  if (!show) return null
  return (
    <Alert tone="warn">
      <p className="font-medium">Kurulum gerekli</p>
      <p className="mt-0.5">
        Supabase SQL Editor’de <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">docs/supabase-reviews.sql</code> dosyasını bir kez çalıştırın.
        Ayrıntılar <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">docs/YORUM_KURULUM.md</code> dosyasında.
      </p>
    </Alert>
  )
}

function CheckRow({
  checked,
  onChange,
  title,
  body,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  title: string
  body: string
  disabled?: boolean
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-3">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[#2168b8]"
      />
      <span>
        <span className="block text-[14px] font-medium text-[#16191d]">{title}</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-[#646b75]">{body}</span>
      </span>
    </label>
  )
}

export default function AdminReviews() {
  const [days, setDays] = useState<'30' | '90' | '365'>('90')
  const q = useAdminData<Payload>(`/api/admin/reviews?days=${days}`)
  const [filter, setFilter] = useState<Filter>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'bad' | 'info'; text: string } | null>(null)
  const [bookingId, setBookingId] = useState('')
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<SearchResult[] | null>(null)

  const data = q.data
  const reviews = useMemo(() => (data?.reviews ?? []).filter((r) => filter === 'all' || r.status === filter), [data, filter])
  const reviewByRequest = useMemo(() => new Map((data?.reviews ?? []).map((r) => [r.requestId, r])), [data])
  const statsByPlace = useMemo(() => new Map((data?.google ?? []).map((g) => [g.placeId, g])), [data])

  function replaceReview(next: AdminReview) {
    q.setData((d) => (d ? { ...d, reviews: d.reviews.map((r) => (r.id === next.id ? next : r)) } : d))
  }

  async function patchReview(id: string, body: Record<string, unknown>, key: string) {
    setBusy(key)
    setNotice(null)
    const r = await adminFetch<{ review: AdminReview }>(`/api/admin/reviews/${id}`, { method: 'PATCH', body })
    setBusy(null)
    if (r.ok) replaceReview(r.data.review)
    else setNotice({ tone: 'bad', text: r.error })
  }

  async function saveSettings(patch: Partial<ReviewSettings>, key = 'settings') {
    if (!data) return
    setBusy(key)
    setNotice(null)
    const r = await adminFetch<{ settings: ReviewSettings }>('/api/admin/reviews/settings', { method: 'PUT', body: patch })
    setBusy(null)
    if (r.ok) q.setData((d) => (d ? { ...d, settings: r.data.settings } : d))
    else setNotice({ tone: 'bad', text: r.error })
  }

  function setPlaces(places: GooglePlaceLink[]) {
    void saveSettings({ googlePlaces: places }, 'places')
  }

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault()
    const id = bookingId.trim()
    if (!id) return
    setBusy('send')
    setNotice(null)
    const r = await adminFetch<{ resent: boolean; email: string | null }>('/api/admin/reviews/send', { method: 'POST', body: { bookingId: id } })
    setBusy(null)
    if (r.ok) {
      setNotice({ tone: 'info', text: `${r.data.resent ? 'Davet yeniden gönderildi' : 'Davet gönderildi'}: ${r.data.email ?? ''}` })
      setBookingId('')
      void q.reload()
    } else setNotice({ tone: 'bad', text: r.error })
  }

  async function refreshGoogle() {
    setBusy('google')
    setNotice(null)
    const r = await adminFetch<{ summary: { updated: number; failed: number }; google: GooglePlaceStats[] }>('/api/admin/reviews/google', { method: 'POST' })
    setBusy(null)
    if (r.ok) {
      q.setData((d) => (d ? { ...d, google: r.data.google } : d))
      setNotice({ tone: r.data.summary.failed ? 'bad' : 'info', text: `Google puanı güncellendi: ${r.data.summary.updated} başarılı, ${r.data.summary.failed} hatalı.` })
    } else setNotice({ tone: 'bad', text: r.error })
  }

  async function runSearch(e: React.FormEvent) {
    e.preventDefault()
    setBusy('search')
    setNotice(null)
    const r = await adminFetch<{ places: SearchResult[] }>(`/api/admin/reviews/google?q=${encodeURIComponent(search.trim())}`)
    setBusy(null)
    if (r.ok) setResults(r.data.places)
    else setNotice({ tone: 'bad', text: r.error })
  }

  const s = data?.stats
  const places = data?.settings.googlePlaces ?? []

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Misafir yorumları"
        subtitle="Tur bitince misafire e-postayla değerlendirme daveti gider. 4–5 puan veren ve izin veren misafirlerin yorumu ve fotoğrafları tur sayfasında görünür; düşük puanlar yalnızca ekibe gelir."
        right={
          <Segmented<'30' | '90' | '365'>
            fit
            value={days}
            onChange={setDays}
            options={[
              { value: '30', label: '30 gün' },
              { value: '90', label: '90 gün' },
              { value: '365', label: '1 yıl' },
            ]}
          />
        }
      />
      <Setup show={q.setupRequired} />
      {q.error && !q.setupRequired && <Alert>{q.error}</Alert>}
      {data && (!data.emailConfigured || !data.translationConfigured) && (
        <Alert tone="warn">
          {!data.emailConfigured && <p>RESEND_API_KEY tanımlı değil: davet e-postaları gönderilemez.</p>}
          {!data.translationConfigured && <p>ANTHROPIC_API_KEY tanımlı değil: yorumlar çevrilmez, orijinal dilinde gösterilir.</p>}
        </Alert>
      )}
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

      {s && (
        <Stats
          items={[
            { label: 'Gönderilen davet', value: s.invited, sub: s.failed ? `${s.failed} gönderilemedi` : `${s.opened} açıldı` },
            { label: 'Gelen yorum', value: s.reviews, sub: s.invited ? `Davetlerin %${Math.round((s.reviews / s.invited) * 100)}’i` : undefined },
            { label: 'Sitede', value: s.published, sub: `${s.photos} fotoğraf`, tone: 'good' },
            {
              label: 'Ortalama puan',
              value: s.average == null ? '—' : s.average.toLocaleString('tr-TR', { maximumFractionDigits: 2 }),
              sub: s.pending ? `${s.pending} onay bekliyor` : undefined,
            },
          ]}
        />
      )}

      <Section
        first
        title="Yorumlar"
        aside={
          <Segmented<Filter>
            fit
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Tümü' },
              { value: 'pending', label: 'Onay bekleyen' },
              { value: 'published', label: 'Sitede' },
              { value: 'private', label: 'Yalnızca ekip' },
              { value: 'hidden', label: 'Gizlenen' },
            ]}
          />
        }
      >
        {reviews.length === 0 ? (
          <p className="border-y border-[#e9ebee] py-8 text-center text-[14px] text-[#646b75]">{data ? 'Bu aralıkta yorum yok.' : 'Yükleniyor…'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-[14px]" data-testid="reviews-table">
              <thead className="border-b border-[#e9ebee]">
                <tr>
                  <th className={`${ui.th} w-32`}>Tarih</th>
                  <th className={`${ui.th} w-48`}>Misafir ve tur</th>
                  <th className={`${ui.th} w-14`}>Puan</th>
                  <th className={ui.th}>Yorum</th>
                  <th className={`${ui.th} w-40`}>Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef0f2]">
                {reviews.map((r) => (
                  <tr key={r.id} className="align-top" data-testid="review-row">
                    <td className={`${ui.td} text-[#646b75]`}>{fmtDateTime(r.createdAt)}</td>
                    <td className={ui.td}>
                      <p className="font-medium">{r.displayName}</p>
                      <p className="mt-0.5 text-[13px] text-[#646b75]">{r.tourTitle ?? '—'}</p>
                      <p className="text-[13px] text-[#646b75]">
                        {dateOnly(r.tourDate)} · {LANG[r.locale] ?? r.locale}
                      </p>
                    </td>
                    <td className={`${ui.td} font-semibold tabular-nums ${r.rating <= 2 ? 'text-rose-600' : r.rating >= 4 ? 'text-emerald-700' : ''}`}>{r.rating}</td>
                    <td className={ui.td}>
                      {r.comment ? <p className="whitespace-pre-line">{r.comment}</p> : <p className="text-[#8a919a]">Yorum yazılmadı</p>}
                      {r.comment && r.translations.tr && r.originalLanguage !== 'tr' && (
                        <p className="mt-1.5 whitespace-pre-line border-l-2 border-[#e3e6ea] pl-2.5 text-[13px] text-[#3b4149]">Türkçesi: {r.translations.tr}</p>
                      )}
                      {r.comment && (
                        <p className="mt-1 text-[13px] text-[#646b75]">
                          {r.translatedAt
                            ? `Çevrildi${r.originalLanguage ? ` · orijinal dil: ${r.originalLanguage.toUpperCase()}` : ''}`
                            : r.translationError
                              ? `Çeviri hatası: ${r.translationError}`
                              : 'Çeviri bekliyor'}
                          {(!r.translatedAt || r.translationError) && data?.translationConfigured && (
                            <button
                              type="button"
                              className="ml-2 font-medium text-primary hover:underline disabled:opacity-50"
                              disabled={busy === `tr-${r.id}`}
                              onClick={() => patchReview(r.id, { retranslate: true }, `tr-${r.id}`)}
                            >
                              {busy === `tr-${r.id}` ? 'Çevriliyor…' : 'Şimdi çevir'}
                            </button>
                          )}
                        </p>
                      )}
                      {r.photos.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {r.photos.map((p) => (
                            <div key={p.path} className="w-20">
                              <a href={p.url} target="_blank" rel="noopener noreferrer" className="block h-20 w-20 overflow-hidden rounded-md bg-[#eef0f3]">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={p.thumbUrl} alt="" className={`h-full w-full object-cover ${p.hidden ? 'opacity-30 grayscale' : ''}`} />
                              </a>
                              <button
                                type="button"
                                className="mt-1 w-full text-center text-[12px] font-medium text-[#646b75] hover:text-[#16191d] disabled:opacity-50"
                                disabled={busy === p.path}
                                onClick={() => patchReview(r.id, { photo: { path: p.path, hidden: !p.hidden } }, p.path)}
                              >
                                {p.hidden ? 'Göster' : 'Gizle'}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className={ui.td}>
                      <StatusDot tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</StatusDot>
                      {!r.consentPublic && <p className="mt-1 text-[12px] text-[#8a919a]">Misafir sitede gösterilmesini istemedi</p>}
                      <div className="mt-2 flex flex-wrap gap-1">
                        {r.status !== 'published' && r.consentPublic && (
                          <button
                            type="button"
                            className={`${ui.btnSecondary} h-8 px-2.5 text-[13px]`}
                            disabled={busy === r.id}
                            onClick={() => patchReview(r.id, { status: 'published' }, r.id)}
                          >
                            Yayınla
                          </button>
                        )}
                        {r.status === 'published' && (
                          <button
                            type="button"
                            className={`${ui.btnSecondary} h-8 px-2.5 text-[13px]`}
                            disabled={busy === r.id}
                            onClick={() => patchReview(r.id, { status: 'hidden' }, r.id)}
                          >
                            Siteden kaldır
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Davetler" aside={data ? `Son ${data.days} gün` : undefined}>
        <form onSubmit={sendInvite} className="mb-5 flex flex-wrap items-end gap-2">
          <label className="min-w-0">
            <span className={ui.label}>Tek rezervasyona davet gönder</span>
            <input
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              placeholder="Rezervasyon numarası"
              className={`${inputFixed} w-72 max-w-full`}
            />
          </label>
          <button type="submit" className={ui.btnSecondary} disabled={busy === 'send' || !bookingId.trim()}>
            {busy === 'send' ? 'Gönderiliyor…' : 'Davet gönder'}
          </button>
        </form>
        {(data?.requests.length ?? 0) === 0 ? (
          <p className="border-y border-[#e9ebee] py-8 text-center text-[14px] text-[#646b75]">
            {data ? 'Henüz davet gönderilmedi. Günlük görev her sabah dünkü turların misafirlerine gönderir.' : 'Yükleniyor…'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-[14px]">
              <thead className="border-b border-[#e9ebee]">
                <tr>
                  <th className={`${ui.th} w-32`}>Gönderim</th>
                  <th className={ui.th}>Misafir</th>
                  <th className={ui.th}>Tur</th>
                  <th className={`${ui.th} w-12`}>Dil</th>
                  <th className={`${ui.th} w-44`}>Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef0f2]">
                {data!.requests.map((r) => {
                  const review = reviewByRequest.get(r.id)
                  return (
                    <tr key={r.id} className="align-top">
                      <td className={`${ui.td} text-[#646b75]`}>{fmtDateTime(r.sentAt ?? r.createdAt)}</td>
                      <td className={ui.td}>
                        <p>{[r.firstName, r.lastName].filter(Boolean).join(' ') || '—'}</p>
                        <p className="text-[13px] text-[#646b75]">{r.email}</p>
                      </td>
                      <td className={ui.td}>
                        <p>{r.tourTitle ?? '—'}</p>
                        <p className="text-[13px] text-[#646b75]">{dateOnly(r.tourDate)}</p>
                      </td>
                      <td className={`${ui.td} text-[#646b75]`}>{LANG[r.locale] ?? r.locale}</td>
                      <td className={ui.td}>
                        {review ? (
                          <StatusDot tone="good">Yorum yaptı · {review.rating} puan</StatusDot>
                        ) : r.status === 'failed' ? (
                          <>
                            <StatusDot tone="bad">Gönderilemedi</StatusDot>
                            {r.error && <p className="mt-1 text-[12px] text-[#8a919a]">{r.error}</p>}
                          </>
                        ) : r.status === 'sent' ? (
                          <StatusDot tone={r.openedAt ? 'info' : 'muted'}>{r.openedAt ? 'Bağlantıyı açtı' : 'Gönderildi'}</StatusDot>
                        ) : (
                          <StatusDot tone="muted">Sırada</StatusDot>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {data && (
        <Section title="Ayarlar">
          <div className="max-w-2xl divide-y divide-[#eef0f2] border-y border-[#e9ebee]">
            <CheckRow
              checked={data.settings.requestsEnabled}
              disabled={busy === 'settings'}
              onChange={(v) => saveSettings({ requestsEnabled: v })}
              title="Tur sonrası davet e-postası gönder"
              body="Her sabah, dün biten turların ödenmiş veya onaylı rezervasyonlarına bir kez gönderilir. Acente rezervasyonlarına gönderilmez."
            />
            <CheckRow
              checked={data.settings.autoPublish}
              disabled={busy === 'settings'}
              onChange={(v) => saveSettings({ autoPublish: v })}
              title="Olumlu yorumları hemen yayınla"
              body="Kapalıysa 4–5 puanlı yorumlar “Onay bekleyen” listesine düşer ve siz yayınlayana kadar sitede görünmez."
            />
            <CheckRow
              checked={data.settings.requireCheckin}
              disabled={busy === 'settings'}
              onChange={(v) => saveSettings({ requireCheckin: v })}
              title="Yalnızca check-in yapan misafirlere gönder"
              body="Check-in panelinde okutulmayan rezervasyonlara davet gitmez. Check-in kullanılmayan günlerde kimseye gitmeyeceği için dikkatli açın."
            />
          </div>
        </Section>
      )}

      {data && (
        <Section
          title="Google puanı"
          aside={
            places.length > 0 && data.googleConfigured ? (
              <button type="button" className={`${ui.btnSecondary} h-9 text-[14px]`} disabled={busy === 'google'} onClick={refreshGoogle}>
                {busy === 'google' ? 'Güncelleniyor…' : 'Şimdi güncelle'}
              </button>
            ) : undefined
          }
        >
          <p className="mb-4 max-w-3xl text-[14px] text-[#646b75]">
            Bağladığınız Google işletmesinin puanı ve yorum sayısı her sabah otomatik çekilir; seçtiğiniz turların sayfasında ve tur kartlarında Sanity’deki elle girilen
            puan yerine bu güncel değer görünür. Listedeki ilk işletme, sitenin alt bilgisindeki Google puanında da kullanılır.
          </p>
          {!data.googleConfigured && (
            <Alert tone="info">
              Google puanı için Vercel’de <code className="rounded bg-white/70 px-1 text-[13px]">GOOGLE_PLACES_API_KEY</code> tanımlayın (Google Cloud’da “Places API (New)” açık
              bir anahtar). Kurulum adımları docs/YORUM_KURULUM.md dosyasında.
            </Alert>
          )}

          {places.length > 0 && (
            <div className="mt-4 space-y-6">
              {places.map((p) => {
                const st = statsByPlace.get(p.placeId)
                return (
                  <div key={p.placeId} className="border-t border-[#e9ebee] pt-4" data-testid="google-place">
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium">{st?.name || p.label}</p>
                        <p className="truncate text-[12px] text-[#8a919a]">{p.placeId}</p>
                      </div>
                      <div className="flex items-baseline gap-4 text-[14px]">
                        <span className="tabular-nums">
                          {st?.rating != null ? (
                            <>
                              <strong>{st.rating.toLocaleString('tr-TR', { minimumFractionDigits: 1 })}</strong> · {st.reviewCount?.toLocaleString('tr-TR')} yorum
                            </>
                          ) : (
                            <span className="text-[#8a919a]">Henüz çekilmedi</span>
                          )}
                        </span>
                        <span className="text-[13px] text-[#646b75]">{st?.fetchedAt ? fmtDateTime(st.fetchedAt) : ''}</span>
                        <button
                          type="button"
                          className="text-[13px] font-medium text-rose-600 hover:underline"
                          onClick={() => setPlaces(places.filter((x) => x.placeId !== p.placeId))}
                        >
                          Kaldır
                        </button>
                      </div>
                    </div>
                    {st?.error && <p className="mt-1 text-[13px] text-rose-600">Son deneme: {st.error}</p>}
                    <p className="mt-3 text-[13px] font-medium text-[#3b4149]">Bu puanı gösteren turlar</p>
                    <div className="mt-1 grid gap-x-6 sm:grid-cols-2">
                      {data.tours.map((t) => {
                        const on = p.tourIds.includes(t._id)
                        const elsewhere = places.find((x) => x.placeId !== p.placeId && x.tourIds.includes(t._id))
                        return (
                          <label key={t._id} className="flex items-center gap-2 py-1 text-[14px]">
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-[#2168b8]"
                              checked={on}
                              disabled={busy === 'places'}
                              onChange={(e) =>
                                setPlaces(
                                  places.map((x) =>
                                    x.placeId === p.placeId
                                      ? { ...x, tourIds: e.target.checked ? [...x.tourIds, t._id] : x.tourIds.filter((id) => id !== t._id) }
                                      : e.target.checked
                                        ? { ...x, tourIds: x.tourIds.filter((id) => id !== t._id) }
                                        : x
                                  )
                                )
                              }
                            />
                            <span className={elsewhere && !on ? 'text-[#8a919a]' : ''}>{t.title}</span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {data.googleConfigured && (
            <form onSubmit={runSearch} className="mt-6 border-t border-[#e9ebee] pt-4">
              <span className={ui.label}>İşletme ekle</span>
              <div className="flex flex-wrap gap-2">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Google’daki işletme adı, ör. Poseidon Tekne Turu Çeşme"
                  className={`${inputFixed} w-[420px] max-w-full`}
                />
                <button type="submit" className={ui.btnSecondary} disabled={busy === 'search' || search.trim().length < 3}>
                  {busy === 'search' ? 'Aranıyor…' : 'Ara'}
                </button>
              </div>
              {results && (
                <div className="mt-3 divide-y divide-[#eef0f2] border-y border-[#e9ebee]">
                  {results.length === 0 && <p className="py-3 text-[14px] text-[#646b75]">Sonuç bulunamadı.</p>}
                  {results.map((r) => {
                    const linked = places.some((p) => p.placeId === r.placeId)
                    return (
                      <div key={r.placeId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="font-medium">{r.name}</p>
                          <p className="text-[13px] text-[#646b75]">
                            {r.address}
                            {r.rating != null ? ` · ${r.rating} puan · ${r.reviewCount?.toLocaleString('tr-TR')} yorum` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          className={`${ui.btnSecondary} h-9 text-[14px]`}
                          disabled={linked || busy === 'places'}
                          onClick={() => {
                            setPlaces([...places, { placeId: r.placeId, label: r.name ?? r.placeId, tourIds: [] }])
                            setResults(null)
                            setSearch('')
                          }}
                        >
                          {linked ? 'Bağlı' : 'Bağla'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </form>
          )}
        </Section>
      )}
    </div>
  )
}
