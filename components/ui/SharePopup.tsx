'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { Check, Copy, Mail, X as CloseIcon } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import WhatsappGlyph from './WhatsappGlyph'
import styles from './SharePopup.module.css'

const SHARE_LABELS: Record<
  SiteLocale,
  {
    title: string
    copyLink: string
    copied: string
    close: string
    whatsapp: string
    email: string
    telegram: string
    facebook: string
    x: string
  }
> = {
  tr: {
    title: 'BUNU PAYLAŞ',
    copyLink: 'Bağlantıyı Kopyala',
    copied: 'Kopyalandı!',
    close: 'Kapat',
    whatsapp: 'WhatsApp',
    email: 'E-posta',
    telegram: 'Telegram',
    facebook: 'Facebook',
    x: 'X',
  },
  en: {
    title: 'SHARE THIS',
    copyLink: 'Copy Link',
    copied: 'Copied!',
    close: 'Close',
    whatsapp: 'WhatsApp',
    email: 'Email',
    telegram: 'Telegram',
    facebook: 'Facebook',
    x: 'X',
  },
  de: {
    title: 'TEILEN',
    copyLink: 'Link kopieren',
    copied: 'Kopiert!',
    close: 'Schließen',
    whatsapp: 'WhatsApp',
    email: 'E-Mail',
    telegram: 'Telegram',
    facebook: 'Facebook',
    x: 'X',
  },
  ru: {
    title: 'ПОДЕЛИТЬСЯ',
    copyLink: 'Скопировать ссылку',
    copied: 'Скопировано!',
    close: 'Закрыть',
    whatsapp: 'WhatsApp',
    email: 'Эл. почта',
    telegram: 'Telegram',
    facebook: 'Facebook',
    x: 'X',
  },
}

const TELEGRAM_PATH =
  'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z'
const FACEBOOK_PATH = 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z'
const X_PATH =
  'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z'

function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d={d} />
    </svg>
  )
}

interface SharePopupProps {
  title: string
  description?: string | null
  imageUrl?: string | null
  /** Paylaşılacak sayfanın locale önekli yolu; verilmezse açık olan sayfa paylaşılır. */
  path?: string | null
  locale: SiteLocale
  onClose: () => void
}

/** Sitedeki tek paylaşım penceresi: galeri, tur/yat kartları ve blog buradan paylaşır.
    Kartın içinden açıldığında etkilenmemesi için sayfanın köküne eklenir. */
export default function SharePopup({ title, description, imageUrl, path, locale, onClose }: SharePopupProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [copied, setCopied] = useState(false)
  const ui = SHARE_LABELS[locale] ?? SHARE_LABELS.tr

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [])

  // Pencere yalnızca tıklamayla açılır; sunucuda çizilmez.
  if (typeof document === 'undefined') return null

  const url = `${window.location.origin}${path || window.location.pathname}`
  const text = encodeURIComponent(title)
  const link = encodeURIComponent(url)

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* pano erişimi yoksa sessizce yok say */
    }
  }

  const targets = [
    { key: 'whatsapp', label: ui.whatsapp, icon: <WhatsappGlyph />, href: `https://wa.me/?text=${text}%20${link}` },
    { key: 'email', label: ui.email, icon: <Mail aria-hidden />, href: `mailto:?subject=${text}&body=${link}` },
    {
      key: 'telegram',
      label: ui.telegram,
      icon: <Glyph d={TELEGRAM_PATH} />,
      href: `https://t.me/share/url?url=${link}&text=${text}`,
    },
    {
      key: 'facebook',
      label: ui.facebook,
      icon: <Glyph d={FACEBOOK_PATH} />,
      href: `https://www.facebook.com/sharer/sharer.php?u=${link}`,
    },
    { key: 'x', label: ui.x, icon: <Glyph d={X_PATH} />, href: `https://twitter.com/intent/tweet?url=${link}&text=${text}` },
  ]

  return createPortal(
    <dialog
      ref={dialogRef}
      className={`siteFontScope ${styles.dialog}`}
      aria-labelledby="share-popup-title"
      onClose={onClose}
      onClick={(e) => {
        // Kartın içinden açıldığında tıklama karta ulaşmasın.
        e.stopPropagation()
        if (e.target === e.currentTarget) e.currentTarget.close()
      }}
    >
      <div className={styles.panel}>
        <div className={styles.header}>
          <h2 id="share-popup-title" className={styles.title}>
            {ui.title}
          </h2>
          <button
            type="button"
            className={styles.close}
            onClick={() => dialogRef.current?.close()}
            aria-label={ui.close}
            title={ui.close}
          >
            <CloseIcon aria-hidden />
          </button>
        </div>

        <div className={styles.preview}>
          {imageUrl && <Image src={imageUrl} alt="" width={128} height={128} className={styles.thumb} />}
          <div className={styles.info}>
            <p className={styles.itemTitle}>{title}</p>
            {description && <p className={styles.itemDesc}>{description}</p>}
          </div>
        </div>

        <div className={styles.options}>
          <button type="button" className={styles.option} onClick={handleCopyLink} aria-live="polite">
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? ui.copied : ui.copyLink}
          </button>
          {targets.map((t) => (
            <a
              key={t.key}
              className={styles.option}
              href={t.href}
              {...(t.key === 'email' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
            >
              {t.icon}
              {t.label}
            </a>
          ))}
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
