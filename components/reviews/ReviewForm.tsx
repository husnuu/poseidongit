'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Camera, Check, Loader2, X } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import { MAX_COMMENT, MAX_PHOTOS, REVIEW_PAGE_TEXT } from '@/lib/reviews/text'

const STAR_ON = '#f5a623'
const STAR_OFF = '#d9dde3'
/** Sunucuya gönderilen toplam boyut (Vercel istek sınırı 4,5 MB) için hedef. */
const MAX_EDGE = 1600
const BUDGET_BYTES = 3_900_000

function StarIcon({ fill, size }: { fill: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden focusable="false">
      <path
        fill={fill}
        d="M12 2.6l2.83 5.93 6.47.82-4.76 4.5 1.2 6.42L12 17.1l-5.74 3.17 1.2-6.42-4.76-4.5 6.47-.82z"
      />
    </svg>
  )
}

export function StarsDisplay({ value, label, size = 30 }: { value: number; label: string; size?: number }) {
  return (
    <div className="flex gap-1" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} size={size} fill={n <= value ? STAR_ON : STAR_OFF} />
      ))}
    </div>
  )
}

type Photo = { id: string; blob: Blob; url: string }

/** Fotoğrafı tarayıcıda küçültüp JPEG'e çevirir (iPhone HEIC dahil; konum bilgisi de böylece düşer). */
async function shrink(file: File, quality: number): Promise<Blob> {
  const src = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = src
    await img.decode()
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas')
    ctx.drawImage(img, 0, 0, w, h)
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality))
    if (!blob) throw new Error('encode')
    return blob
  } finally {
    URL.revokeObjectURL(src)
  }
}

type Done = 'published' | 'pending' | 'private'

export default function ReviewForm({
  token,
  locale,
  initialRating,
  defaultName,
  homeHref,
}: {
  token: string
  locale: SiteLocale
  initialRating: number
  defaultName: string
  homeHref: string
}) {
  const t = REVIEW_PAGE_TEXT[locale]
  const [rating, setRating] = useState(initialRating)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')
  const [name, setName] = useState(defaultName)
  const [consent, setConsent] = useState(true)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [processing, setProcessing] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<Done | null>(null)
  const [already, setAlready] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const photosRef = useRef(photos)
  photosRef.current = photos

  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), [])

  const shown = hover || rating

  async function addFiles(list: FileList | null) {
    if (!list || list.length === 0) return
    setError(null)
    const room = MAX_PHOTOS - photos.length - processing
    const files = Array.from(list).slice(0, Math.max(0, room))
    if (list.length > room) setError(t.tooManyPhotos)
    setProcessing((n) => n + files.length)
    for (const f of files) {
      try {
        const blob = await shrink(f, 0.82)
        setPhotos((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, blob, url: URL.createObjectURL(blob) }])
      } catch {
        setError(t.unreadablePhoto(f.name))
      } finally {
        setProcessing((n) => n - 1)
      }
    }
  }

  function removePhoto(id: string) {
    setPhotos((prev) => {
      const p = prev.find((x) => x.id === id)
      if (p) URL.revokeObjectURL(p.url)
      return prev.filter((x) => x.id !== id)
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (sending || processing > 0) return
    if (rating < 1) return setError(t.needRating)
    if (!name.trim()) return setError(t.needName)
    setError(null)
    setSending(true)
    try {
      // Toplam boyut sınırı aşılırsa fotoğraflar daha düşük kalitede yeniden sıkıştırılır.
      let blobs = photos.map((p) => p.blob)
      let total = blobs.reduce((s, b) => s + b.size, 0)
      if (total > BUDGET_BYTES) {
        blobs = await Promise.all(blobs.map((b) => shrink(new File([b], 'p.jpg', { type: 'image/jpeg' }), 0.6)))
        total = blobs.reduce((s, b) => s + b.size, 0)
      }
      const fd = new FormData()
      fd.set('token', token)
      fd.set('rating', String(rating))
      fd.set('comment', comment)
      fd.set('displayName', name)
      fd.set('consent', consent ? '1' : '0')
      blobs.forEach((b, i) => fd.append('photos', b, `photo-${i + 1}.jpg`))
      const res = await fetch('/api/reviews/submit', { method: 'POST', body: fd })
      const data = (await res.json().catch(() => ({}))) as { status?: Done; already?: boolean }
      if (res.ok && data.status) {
        setDone(data.status)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else if (res.status === 409 && data.already) {
        setAlready(true)
      } else if (res.status === 422) {
        setError(t.unreadablePhoto(''))
      } else {
        setError(t.sendError)
      }
    } catch {
      setError(t.sendError)
    } finally {
      setSending(false)
    }
  }

  if (done || already) {
    const body = already ? t.alreadyBody : done === 'published' ? t.thanksPublic : done === 'pending' ? t.thanksPending : t.thanksPrivate
    return (
      <div className="text-center" data-testid="review-thanks">
        <div className="mb-4 flex justify-center">
          <StarsDisplay value={rating} label={`${t.yourRating}: ${rating}/5`} />
        </div>
        <h2 className="text-[22px] font-extrabold text-[#131719]">{already ? t.alreadyTitle : t.thanksTitle}</h2>
        <p className="mx-auto mt-2 max-w-[420px] text-[15px] leading-relaxed text-[#58595b]">{body}</p>
        <Link
          href={homeHref}
          className="mt-7 inline-flex h-12 items-center justify-center rounded-lg border-2 border-[#2168b8] px-6 text-[14px] font-extrabold uppercase tracking-[0.02em] text-[#2168b8] transition-colors hover:bg-[#2168b8] hover:text-white"
        >
          {t.backHome}
        </Link>
      </div>
    )
  }

  const inputCls =
    'w-full rounded-lg border border-[#d7dde4] bg-white px-4 py-3 text-[15px] text-[#131719] placeholder:text-[#9aa3ad] outline-none transition focus:border-[#2168b8] focus:ring-2 focus:ring-[#2168b8]/15'

  return (
    <form onSubmit={submit} noValidate data-testid="review-form">
      <div className="text-center">
        <h2 className="text-[22px] font-extrabold uppercase leading-tight tracking-[0.01em] text-[#2168b8] [-webkit-text-stroke:0.3px_currentColor] sm:text-[24px]">
          {t.title}
        </h2>
        <p className="mx-auto mt-2 max-w-[400px] text-[15px] leading-relaxed text-[#58595b]">{t.subtitle}</p>
      </div>

      <fieldset className="mt-6">
        <legend className="sr-only">{t.title}</legend>
        <div className="flex justify-center gap-1.5 sm:gap-2" onMouseLeave={() => setHover(0)} role="radiogroup">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={t.ratingAria(n)}
              data-testid={`review-star-${n}`}
              onClick={() => {
                setRating(n)
                setError(null)
              }}
              onMouseEnter={() => setHover(n)}
              className="rounded-md p-0.5 transition-transform active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2168b8]"
            >
              <StarIcon size={46} fill={n <= shown ? STAR_ON : STAR_OFF} />
            </button>
          ))}
        </div>
        <p className="mt-2 h-5 text-center text-[14px] font-semibold text-[#131719]" aria-live="polite">
          {shown ? t.ratingLabels[shown - 1] : ''}
        </p>
      </fieldset>

      <label className="mt-5 block">
        <span className="sr-only">{t.commentLabel}</span>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value.slice(0, MAX_COMMENT))}
          placeholder={t.commentPlaceholder}
          rows={5}
          className={`${inputCls} min-h-[136px] resize-y leading-relaxed`}
          data-testid="review-comment"
        />
        {comment.length > MAX_COMMENT - 200 ? (
          <span className="mt-1 block text-right text-[12px] tabular-nums text-[#8a939d]">
            {comment.length}/{MAX_COMMENT}
          </span>
        ) : null}
      </label>

      <div className="mt-6 border-t border-[#eef1f4] pt-5">
        <p className="text-[15px] font-bold text-[#131719]">{t.photosTitle}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-[#6b7480]">{t.photosHint}</p>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((p) => (
            <div key={p.id} className="relative aspect-square overflow-hidden rounded-lg bg-[#eef1f4]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removePhoto(p.id)}
                aria-label={t.removePhoto}
                className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ))}
          {Array.from({ length: processing }, (_, i) => (
            <div key={`p${i}`} className="flex aspect-square items-center justify-center rounded-lg bg-[#eef1f4] text-[#6b7480]">
              <Loader2 className="h-5 w-5 animate-spin" aria-label={t.photoProcessing} />
            </div>
          ))}
          {photos.length + processing < MAX_PHOTOS ? (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-[#c9d6e3] text-[#2168b8] transition-colors hover:border-[#2168b8] hover:bg-[#f4f8fc]"
              data-testid="review-add-photo"
            >
              <Camera className="h-6 w-6" aria-hidden />
              <span className="px-1 text-center text-[12px] font-bold">{t.addPhoto}</span>
            </button>
          ) : null}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          tabIndex={-1}
          data-testid="review-photo-input"
          onChange={(e) => {
            void addFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      <label className="mt-6 block border-t border-[#eef1f4] pt-5">
        <span className="text-[15px] font-bold text-[#131719]">{t.nameLabel}</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 60))}
          className={`${inputCls} mt-2`}
          autoComplete="name"
          data-testid="review-name"
        />
        <span className="mt-1 block text-[13px] text-[#6b7480]">{t.nameHint}</span>
      </label>

      <label className="mt-5 flex cursor-pointer items-start gap-3">
        <span className="relative mt-0.5 flex h-6 w-6 shrink-0">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="peer absolute inset-0 h-6 w-6 cursor-pointer appearance-none rounded-md border-2 border-[#b8c2cd] bg-white transition-colors checked:border-[#131719] checked:bg-[#131719] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2168b8]"
            data-testid="review-consent"
          />
          <Check className="pointer-events-none absolute inset-0 m-auto h-4 w-4 text-white opacity-0 peer-checked:opacity-100" aria-hidden strokeWidth={3} />
        </span>
        <span className="text-[15px] leading-snug text-[#3d4651]">{t.consent}</span>
      </label>

      {error ? (
        <p className="mt-5 rounded-r-lg border-l-4 border-[#d64545] bg-[#fdf1f1] px-4 py-3 text-[14px] text-[#8f2424]" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={sending || processing > 0}
        className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-lg bg-[#2168b8] text-[15px] font-extrabold uppercase tracking-[0.02em] text-white transition-colors hover:bg-[#1b5799] disabled:opacity-60"
        data-testid="review-submit"
      >
        {sending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
        {sending ? t.sending : t.submit}
      </button>
    </form>
  )
}
