'use client'

import { QrCode } from 'lucide-react'
import { onboardPath, type OnboardView } from '@/lib/onboard/paths'
import { getOnboardText } from '@/lib/onboard/text'
import { BottomNav, INK, LangSwitch, Logo, MUTED, NAV_H, NAVY } from './ui'

/** Portal dışındaki tam sayfalar (sipariş takip) için aynı üst çubuk ve alt menü. */
export function OnboardFrame({
  locale,
  code,
  active,
  logoUrl,
  children,
}: {
  locale: 'tr' | 'en'
  code: string | null
  active: OnboardView
  logoUrl: string | null
  children: React.ReactNode
}) {
  const t = getOnboardText(locale)
  return (
    <div lang={locale} className="min-h-[100dvh] bg-white" style={{ paddingBottom: `calc(${NAV_H}px + env(safe-area-inset-bottom))` }}>
      <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
        <a href={onboardPath(code, { lang: locale })} aria-label={t.nav.home}>
          <Logo url={logoUrl} className="h-7" />
        </a>
        <LangSwitch locale={locale} label={t.langLabel} />
      </div>
      {children}
      <BottomNav active={active} t={t} hrefFor={(v) => onboardPath(code, { view: v, lang: locale })} />
    </div>
  )
}

export function OnboardInvalid({ locale, orderOf }: { locale: 'tr' | 'en'; /** Sipariş takip sayfası: bu konumun "Siparişlerim" ekranına döner. */ orderOf?: string }) {
  const t = getOnboardText(locale)
  return (
    <div lang={locale} className="min-h-[100dvh] bg-white">
      <div className="mx-auto flex h-14 max-w-xl items-center justify-end px-4">
        <LangSwitch locale={locale} label={t.langLabel} />
      </div>
      <div className="mx-auto flex max-w-md flex-col items-center px-6 pt-14 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e8f0fa]" style={{ color: NAVY }}>
          <QrCode className="h-8 w-8" aria-hidden />
        </span>
        <h1 className="mt-5 text-[23px] font-semibold" style={{ color: INK }}>{orderOf ? t.orderNotFoundTitle : t.invalidTitle}</h1>
        <p className="mt-2 text-[16px] leading-relaxed" style={{ color: MUTED }}>{orderOf ? t.orderNotFoundBody : t.invalidBody}</p>
        <a
          href={orderOf ? onboardPath(orderOf, { view: 'orders', lang: locale }) : onboardPath(null, { lang: locale })}
          className="mt-8 inline-flex h-12 items-center rounded-full px-6 text-[15.5px] font-semibold text-white"
          style={{ background: NAVY }}
        >
          {orderOf ? t.views.orders : t.views.program}
        </a>
      </div>
    </div>
  )
}
