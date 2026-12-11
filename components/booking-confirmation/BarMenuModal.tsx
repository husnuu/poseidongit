'use client'

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import MenuPageClient, { type MenuItemCard } from '@/components/menu/MenuPageClient'
import type { SiteLocale } from '@/lib/i18n/config'

interface BarMenuModalProps {
  locale: SiteLocale
  onClose: () => void
  closeAria?: string
  loadingLabel?: string
}

/** Rezervasyon onay sayfasındaki "Bar menüsünü gör" tıklanınca ayrı bir sayfaya
    gitmek yerine açılan popup — /menu sayfasıyla aynı MenuPageClient içeriğini
    bir modal içinde gösterir, veriyi /api/menu-items'tan kendi çeker.
    MenuPageClient (variant="modal") popup'ın kaydırma alanıdır; başlığı aria-labelledby hedefidir. */
export default function BarMenuModal({ locale, onClose, closeAria = 'Kapat', loadingLabel = 'Yükleniyor…' }: BarMenuModalProps) {
  const [items, setItems] = useState<MenuItemCard[] | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose])

  useEffect(() => {
    let cancelled = false
    fetch(`/api/menu-items?locale=${encodeURIComponent(locale)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setItems(Array.isArray(data.items) ? data.items : [])
      })
      .catch(() => {
        if (!cancelled) setItems([])
      })
    return () => {
      cancelled = true
    }
  }, [locale])

  return (
    <div
      className="fixed inset-0 z-[10001] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bar-menu-modal-title"
      onClick={onClose}
    >
      <div
        className="relative flex h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:h-[88vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={closeAria}
          className="absolute right-3 top-3 z-40 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/60"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>

        {items === null ? (
          <>
            <h2 id="bar-menu-modal-title" className="sr-only">
              {loadingLabel}
            </h2>
            <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">{loadingLabel}</div>
          </>
        ) : (
          <MenuPageClient items={items} locale={locale} variant="modal" titleId="bar-menu-modal-title" />
        )}
      </div>
    </div>
  )
}
