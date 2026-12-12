'use client'

import { ArrowUpRight, Check, ChevronDown, Copy, Loader2, MessageCircle, Phone, Star } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { buildWhatsAppHref } from '@/lib/buildWhatsAppHref'
import { ONBOARD_LIMITS } from '@/lib/onboard/config'
import type { CoveGuide, GuideItem, L10n, ReviewLinks, WifiInfo } from '@/lib/onboard/types'
import type { OnboardText } from '@/lib/onboard/text'
import { feedbackSentToday, markFeedbackSent, newKey, track } from './clientStore'
import { GUIDE_ICON, INK, MUTED, NAVY, Notice, PRIMARY } from './ui'

type Loc = (v: L10n) => string

// ─── Koyları keşfet ───────────────────────────────────────────────────────────

export function ExploreView({
  coves,
  t,
  loc,
  locale,
  currentSlug,
  nextSlug,
  routeSlugs,
  selected,
  onSelect,
}: {
  coves: CoveGuide[]
  t: OnboardText
  loc: Loc
  locale: 'tr' | 'en'
  currentSlug: string | null
  nextSlug: string | null
  routeSlugs: string[]
  selected: string | null
  onSelect: (slug: string | null) => void
}) {
  // Rotadaki koylar program sırasıyla önce, diğerleri sonra.
  const ordered = [...coves].sort((a, b) => {
    const ia = routeSlugs.indexOf(a.slug)
    const ib = routeSlugs.indexOf(b.slug)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })
  const cove = selected ? coves.find((c) => c.slug === selected) : null

  if (cove) {
    const badge = cove.slug === currentSlug ? t.currentStop : cove.slug === nextSlug ? t.nextStop : null
    return (
      <article className="mx-auto max-w-xl pb-8">
        {cove.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cove.imageUrl} alt="" className="aspect-[4/3] w-full object-cover sm:rounded-b-[28px]" />
        )}
        <div className="px-4 pt-5">
          {badge && <span className="mb-2 inline-flex rounded-full bg-[#e8f0fa] px-3 py-1 text-[12.5px] font-semibold text-[#123a66]">{badge}</span>}
          <h2 className="font-onboard-display text-[30px] font-semibold leading-tight" style={{ color: NAVY }}>{loc(cove.title)}</h2>
          <p className="mt-3 whitespace-pre-line text-[16px] leading-relaxed" style={{ color: INK }}>{loc(cove.description)}</p>
          {cove.highlights.length > 0 && (
            <>
              <h3 className="mt-6 text-[16px] font-semibold" style={{ color: INK }}>{t.highlights}</h3>
              <ul className="mt-2 space-y-1.5 text-[15px]" style={{ color: MUTED }}>
                {cove.highlights.map((h) => (
                  <li key={h} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: PRIMARY }} aria-hidden />{h}</li>
                ))}
              </ul>
            </>
          )}
          {cove.activities.length > 0 && (
            <>
              <h3 className="mt-6 text-[16px] font-semibold" style={{ color: INK }}>{t.activities}</h3>
              <ul className="mt-2 space-y-1.5 text-[15px]" style={{ color: MUTED }}>
                {cove.activities.map((h) => (
                  <li key={h} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: PRIMARY }} aria-hidden />{h}</li>
                ))}
              </ul>
            </>
          )}
          <a
            href={cove.href[locale]}
            target="_blank"
            rel="noopener"
            className="mt-6 inline-flex h-12 items-center gap-1.5 rounded-full px-5 text-[15px] font-semibold ring-1 ring-zinc-300"
            style={{ color: INK }}
          >
            {t.coveSite}
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </article>
    )
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-4">
      <ul className="space-y-4">
        {ordered.map((c) => {
          const badge = c.slug === currentSlug ? t.currentStop : c.slug === nextSlug ? t.nextStop : null
          return (
            <li key={c.slug}>
              <button
                type="button"
                onClick={() => onSelect(c.slug)}
                className="group relative block w-full overflow-hidden rounded-[24px] text-left shadow-[0_14px_36px_-16px_rgba(11,37,69,0.45)]"
              >
                {c.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.imageUrl} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                ) : (
                  <div className="aspect-[16/10] w-full" style={{ background: NAVY }} />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#06152b]/85 via-[#06152b]/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4">
                  {badge && <span className="mb-1.5 inline-flex rounded-full bg-white px-2.5 py-0.5 text-[12px] font-semibold text-[#0b2545]">{badge}</span>}
                  <p className="font-onboard-display text-[24px] font-semibold leading-tight text-white">{loc(c.title)}</p>
                  <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-white/90">{loc(c.description)}</p>
                </div>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ─── Tekne rehberi ───────────────────────────────────────────────────────────

export function GuideView({ items, t, loc, boatName, boatImageUrl }: { items: GuideItem[]; t: OnboardText; loc: Loc; boatName: string | null; boatImageUrl: string | null }) {
  return (
    <div className="mx-auto max-w-xl pb-8">
      {boatImageUrl && (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={boatImageUrl} alt="" className="aspect-[16/9] w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#06152b]/70 to-transparent" />
          {boatName && <p className="font-onboard-display absolute bottom-3 left-4 text-[26px] font-semibold text-white">{boatName}</p>}
        </div>
      )}
      <div className="px-4 pt-4">
        <p className="text-[15px]" style={{ color: MUTED }}>{t.guideIntro}</p>
        <ul className="mt-4 space-y-2.5">
          {items
            .filter((g) => g.enabled)
            .map((g) => {
              const Icon = GUIDE_ICON[g.icon] ?? GUIDE_ICON.info
              return (
                <li key={g.key} className="flex gap-4 rounded-[20px] border border-zinc-200 bg-white px-4 py-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#eef3f9]" style={{ color: NAVY }}>
                    <Icon className="h-[22px] w-[22px]" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[16.5px] font-semibold" style={{ color: INK }}>{loc(g.title)}</p>
                    {g.deck && loc(g.deck) && (
                      <p className="mt-0.5 text-[13px] font-semibold" style={{ color: PRIMARY }}>
                        {t.deck}: {loc(g.deck)}
                      </p>
                    )}
                    <p className="mt-1 text-[15px] leading-relaxed" style={{ color: MUTED }}>{loc(g.body)}</p>
                  </div>
                </li>
              )
            })}
        </ul>
      </div>
    </div>
  )
}

// ─── Wi-Fi ───────────────────────────────────────────────────────────────────

export function WifiView({ wifi, t, loc, code }: { wifi: WifiInfo | null; t: OnboardText; loc: Loc; code: string | null }) {
  const [copied, setCopied] = useState<'ssid' | 'password' | null>(null)
  const copy = async (what: 'ssid' | 'password', value: string) => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // Eski tarayıcı: geçici alan ile kopyala.
      const ta = document.createElement('textarea')
      ta.value = value
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      try {
        document.execCommand('copy')
      } finally {
        ta.remove()
      }
    }
    setCopied(what)
    if (what === 'password') track('wifi_copy', code)
    window.setTimeout(() => setCopied(null), 2200)
  }
  if (!wifi || !wifi.enabled) {
    return (
      <div className="mx-auto max-w-xl px-4 pt-6">
        <Notice>{t.wifiMissing}</Notice>
      </div>
    )
  }
  const Row = ({ label, value, what, mono }: { label: string; value: string; what: 'ssid' | 'password'; mono?: boolean }) => (
    <div className="flex items-center justify-between gap-3 px-4 py-4">
      <div className="min-w-0">
        <p className="text-[13px] font-medium" style={{ color: MUTED }}>{label}</p>
        <p className={`mt-0.5 break-all text-[20px] font-semibold ${mono ? 'font-mono tracking-wide' : ''}`} style={{ color: INK }} data-testid={`wifi-${what}`}>
          {value || t.noPassword}
        </p>
      </div>
      {value && (
        <button
          type="button"
          onClick={() => copy(what, value)}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14.5px] font-semibold text-white transition-colors"
          style={{ background: copied === what ? '#0f8a4f' : NAVY }}
          aria-live="polite"
        >
          {copied === what ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          {copied === what ? t.copied : t.copy}
        </button>
      )}
    </div>
  )
  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-5">
      <div className="divide-y divide-zinc-100 rounded-[22px] border border-zinc-200 bg-white">
        <Row label={t.wifiNetwork} value={wifi.ssid} what="ssid" />
        <Row label={t.wifiPassword} value={wifi.password} what="password" mono />
      </div>
      {loc(wifi.note) && <p className="mt-3 px-1 text-[14.5px] leading-relaxed" style={{ color: MUTED }}>{loc(wifi.note)}</p>}
    </div>
  )
}

// ─── Yardım & destek ─────────────────────────────────────────────────────────

export function HelpView({
  faqs,
  t,
  loc,
  contact,
  emergency,
  canRequestHelp,
  onRequestHelp,
}: {
  faqs: { q: L10n; a: L10n }[]
  t: OnboardText
  loc: Loc
  contact: { phone: string | null; whatsapp: string | null }
  emergency: L10n
  canRequestHelp: boolean
  onRequestHelp: () => void
}) {
  const [open, setOpen] = useState<number | null>(null)
  const wa = buildWhatsAppHref(contact.whatsapp)
  const tel = contact.phone ? `tel:${contact.phone.replace(/[^\d+]/g, '')}` : null
  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-4">
      {canRequestHelp && (
        <button
          type="button"
          onClick={onRequestHelp}
          className="flex h-14 w-full items-center justify-center rounded-full text-[16.5px] font-semibold text-white"
          style={{ background: NAVY }}
        >
          {t.helpRequest}
        </button>
      )}
      <section className="mt-5 rounded-2xl border border-rose-200 bg-rose-50/60 px-4 py-3.5">
        <p className="text-[15px] font-semibold text-rose-900">{t.emergencyTitle}</p>
        <p className="mt-1 text-[14.5px] leading-relaxed text-rose-950">{loc(emergency)}</p>
      </section>
      {faqs.length > 0 && (
        <section className="mt-7">
          <h2 className="mb-2 text-[18px] font-semibold" style={{ color: INK }}>{t.faq}</h2>
          <ul className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
            {faqs.map((f, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => setOpen(open === i ? null : i)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                  aria-expanded={open === i}
                >
                  <span className="text-[15.5px] font-medium" style={{ color: INK }}>{loc(f.q)}</span>
                  <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${open === i ? 'rotate-180' : ''}`} style={{ color: MUTED }} aria-hidden />
                </button>
                {open === i && <p className="whitespace-pre-line px-4 pb-4 text-[15px] leading-relaxed" style={{ color: MUTED }}>{loc(f.a)}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {(tel || wa) && (
        <section className="mt-7">
          <h2 className="mb-2 text-[18px] font-semibold" style={{ color: INK }}>{t.contactCrew}</h2>
          <div className="flex flex-wrap gap-2.5">
            {tel && (
              <a href={tel} className="inline-flex h-12 items-center gap-2 rounded-full px-5 text-[15px] font-semibold ring-1 ring-zinc-300" style={{ color: INK }}>
                <Phone className="h-4 w-4" aria-hidden />
                {t.call}
              </a>
            )}
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full px-5 text-[15px] font-semibold ring-1 ring-zinc-300" style={{ color: INK }}>
                <MessageCircle className="h-4 w-4" aria-hidden />
                {t.whatsapp}
              </a>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

// ─── Değerlendirme ───────────────────────────────────────────────────────────

/**
 * Puan + yorum ekibe gider. Google / Tripadvisor bağlantıları puandan bağımsız olarak,
 * gönderimden önce de sonra da herkese aynı biçimde gösterilir (yorum filtreleme yok).
 */
export function FeedbackView({ t, locale, code, links, day }: { t: OnboardText; locale: 'tr' | 'en'; code: string | null; links: ReviewLinks; day: string }) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  // Aynı değerlendirme yeniden denenirse ikinci kayıt açılmaz.
  const clientKey = useRef('')

  useEffect(() => {
    if (feedbackSentToday(day)) setSent(true)
  }, [day])

  const submit = async () => {
    if (!rating || busy) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/onboard/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, rating, comment: comment.trim() || null, clientKey: (clientKey.current ||= newKey()), locale }),
      })
      if (!res.ok) throw new Error(String(res.status))
      markFeedbackSent(day)
      setSent(true)
      track('feedback', code)
    } catch {
      setError(t.feedbackFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-5">
      {sent ? (
        <Notice tone="ok">{t.feedbackThanks}</Notice>
      ) : (
        <section className="rounded-[22px] border border-zinc-200 bg-white px-5 py-5">
          <h2 className="font-onboard-display text-[24px] font-semibold" style={{ color: NAVY }}>{t.rateTitle}</h2>
          <p className="mt-1 text-[14px]" style={{ color: MUTED }}>{t.rateHint}</p>
          <div className="mt-4 flex justify-between gap-1" role="radiogroup" aria-label={t.rateTitle}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} · ${t.stars[n - 1]}`}
                onClick={() => setRating(n)}
                className="flex h-14 flex-1 items-center justify-center rounded-2xl transition-transform active:scale-95"
                data-testid={`star-${n}`}
              >
                <Star className="h-10 w-10" strokeWidth={1.6} style={{ color: n <= rating ? '#f5a623' : '#c3ccd8' }} fill={n <= rating ? '#f5a623' : 'none'} aria-hidden />
              </button>
            ))}
          </div>
          <p className="mt-1 h-5 text-center text-[14px] font-medium" style={{ color: INK }}>{rating ? t.stars[rating - 1] : ''}</p>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value.slice(0, ONBOARD_LIMITS.feedbackCommentMax))}
            rows={3}
            maxLength={ONBOARD_LIMITS.feedbackCommentMax}
            placeholder={t.commentPlaceholder}
            className="mt-3 w-full resize-none rounded-xl border border-zinc-300 px-3.5 py-3 text-[16px] outline-none focus:border-[#2168b8] focus:ring-2 focus:ring-[#2168b8]/15"
          />
          {error && (
            <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[14px] text-rose-900" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={submit}
            disabled={!rating || busy}
            className="mt-3 flex h-13 min-h-[52px] w-full items-center justify-center gap-2 rounded-full text-[16.5px] font-semibold text-white disabled:opacity-50"
            style={{ background: NAVY }}
            data-testid="feedback-submit"
          >
            {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
            {t.submit}
          </button>
        </section>
      )}

      {(links.google || links.tripadvisor) && (
        <section className="mt-6" data-testid="review-links">
          <h2 className="text-[18px] font-semibold" style={{ color: INK }}>{t.shareTitle}</h2>
          <p className="mt-1 text-[14.5px]" style={{ color: MUTED }}>
            {t.shareBody(t.shareJoin([links.google ? 'Google' : null, links.tripadvisor ? 'Tripadvisor' : null].filter((x): x is string => !!x)))}
          </p>
          <div className="mt-3 grid gap-2.5">
            {links.google && (
              <a
                href={links.google}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('review:google', code)}
                className="flex h-13 min-h-[52px] items-center justify-between rounded-full px-5 text-[15.5px] font-semibold ring-1 ring-zinc-300"
                style={{ color: INK }}
              >
                {t.google}
                <ArrowUpRight className="h-5 w-5" aria-hidden />
              </a>
            )}
            {links.tripadvisor && (
              <a
                href={links.tripadvisor}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('review:tripadvisor', code)}
                className="flex h-13 min-h-[52px] items-center justify-between rounded-full px-5 text-[15.5px] font-semibold ring-1 ring-zinc-300"
                style={{ color: INK }}
              >
                {t.tripadvisor}
                <ArrowUpRight className="h-5 w-5" aria-hidden />
              </a>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
