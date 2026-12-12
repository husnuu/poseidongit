'use client'

import { QrCode } from 'lucide-react'
import { SiteLogo } from '@/components/staff/staffUi'
import { getQrCustomerText } from '@/lib/qrMenu/customerText'

const PRIMARY = 'var(--primary, #2168b8)'

/** Logo + dil seçimi (TR / EN). Dil değişince sayfa o dilde yeniden yüklenir; sepet korunur. */
export function QrTopBar({ locale, label }: { locale: 'tr' | 'en'; label: string }) {
  const switchTo = (next: 'tr' | 'en') => {
    if (next === locale) return
    const url = new URL(window.location.href)
    url.searchParams.set('lang', next)
    window.location.assign(url.toString())
  }
  return (
    <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
      <SiteLogo className="h-7" />
      <div className="flex items-center gap-0.5 rounded-full bg-zinc-100 p-0.5" role="group" aria-label={label}>
        {(['tr', 'en'] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => switchTo(l)}
            aria-pressed={l === locale}
            lang={l}
            className={`h-8 rounded-full px-3 text-[13px] font-semibold transition-colors ${l === locale ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500'}`}
          >
            {l === 'tr' ? 'TR' : 'EN'}
          </button>
        ))}
      </div>
    </div>
  )
}

export function QrInvalidScreen({ locale }: { locale: 'tr' | 'en' }) {
  const t = getQrCustomerText(locale)
  return (
    <div className="min-h-[100dvh] bg-white">
      <QrTopBar locale={locale} label={t.langLabel} />
      <div className="mx-auto flex max-w-md flex-col items-center px-6 pt-16 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100" style={{ color: PRIMARY }}>
          <QrCode className="h-7 w-7" aria-hidden />
        </span>
        <h1 className="mt-5 text-[22px] font-bold text-zinc-900">{t.invalidQrTitle}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-zinc-600">{t.invalidQrBody}</p>
      </div>
    </div>
  )
}
