'use client'

import { useEffect, useRef, useState } from 'react'
import { Upload, X } from 'lucide-react'
import { Alert, ui } from '@/components/staff/staffUi'
import type { AdminPhoto } from '@/lib/blog/admin'
import { Thumb } from './shared'

const MAX_EDGE = 2000

/** Yüklemeden önce tarayıcıda küçültür (sunucu istek sınırı; iPhone HEIC de JPEG olur). */
async function shrink(file: File): Promise<Blob> {
  const src = URL.createObjectURL(file)
  try {
    const img = new window.Image()
    img.src = src
    await img.decode()
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.86))
    if (!blob) throw new Error('encode')
    return blob
  } finally {
    URL.revokeObjectURL(src)
  }
}

/** Fotoğraf arşivi: listeden seçme ya da bilgisayardan/telefondan yükleme. */
export default function PhotoPicker({
  title,
  photos,
  onPick,
  onUploaded,
  onClose,
}: {
  title: string
  photos: AdminPhoto[]
  onPick: (p: AdminPhoto) => void
  onUploaded: (p: AdminPhoto) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [alt, setAlt] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const needle = query.trim().toLocaleLowerCase('tr')
  const shown = needle ? photos.filter((p) => `${p.alt} ${p.caption}`.toLocaleLowerCase('tr').includes(needle)) : photos

  async function upload() {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const form = new FormData()
      form.set('photo', await shrink(file), 'foto.jpg')
      form.set('alt', alt)
      const res = await fetch('/api/admin/blog/photos', { method: 'POST', credentials: 'include', body: form })
      const data = (await res.json().catch(() => ({}))) as { photo?: AdminPhoto; error?: string }
      if (!res.ok || !data.photo) throw new Error(data.error || 'Fotoğraf yüklenemedi.')
      onUploaded(data.photo)
      onPick(data.photo)
    } catch (e) {
      setError(e instanceof Error && e.message !== 'encode' && e.name === 'Error' ? e.message : 'Fotoğraf açılamadı. Başka bir dosya deneyin.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0d1117]/50 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[92dvh] w-full max-w-4xl flex-col rounded-t-xl bg-white sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-[#e9ebee] px-5 py-3.5">
          <h2 className="text-[16px] font-semibold text-[#16191d]">{title}</h2>
          <button ref={closeRef} type="button" onClick={onClose} className={ui.iconBtn} aria-label="Kapat">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-label="Fotoğraf dosyası"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null)
            setError(null)
          }}
        />
        <div className="space-y-4 overflow-y-auto p-5">
          {error && <Alert>{error}</Alert>}
          {file ? (
            <div className="flex flex-wrap items-end gap-3">
              <label className="min-w-[240px] flex-1">
                <span className={ui.label}>Fotoğrafta ne görünüyor?</span>
                <input className={ui.input} value={alt} maxLength={200} autoFocus placeholder="Örneğin: Gün batımında Dalyan limanı" onChange={(e) => setAlt(e.target.value)} />
              </label>
              <button type="button" className={ui.btnPrimary} disabled={busy || alt.trim().length < 3} onClick={upload}>
                {busy ? 'Yükleniyor…' : 'Yükle ve kullan'}
              </button>
              <button type="button" className={ui.btnSecondary} disabled={busy} onClick={() => setFile(null)}>
                Vazgeç
              </button>
              <p className="w-full text-[13px] text-[#646b75]">{file.name}. Bu açıklama fotoğrafın altında görünür ve Google’da bulunmasına yardım eder.</p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              <button type="button" className={ui.btnSecondary} onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4" aria-hidden />
                Fotoğraf yükle
              </button>
              <input className={`${ui.input} min-w-[200px] flex-1`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Arşivde ara: kale, Alaçatı, koy…" aria-label="Arşivde ara" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
            {shown.map((p) => (
              <button key={p.key} type="button" onClick={() => onPick(p)} className="group text-left" data-testid="photo-option">
                <Thumb photo={p} sizes="220px" className="aspect-[3/2] w-full group-hover:opacity-85" />
                <span className="mt-1.5 line-clamp-2 block text-[13px] leading-snug text-[#3b4149] group-hover:text-primary">{p.caption || p.alt}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 && <p className="py-6 text-center text-[14px] text-[#646b75]">Bu aramada fotoğraf yok.</p>}
        </div>
      </div>
    </div>
  )
}
