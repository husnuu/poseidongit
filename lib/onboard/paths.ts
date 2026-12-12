/** Poseidon Onboard adresleri (istemci + sunucu). QR kodlar kısa /q/<kod> adresini taşır, o da buraya yönlenir. */

export type OnboardView = 'home' | 'menu' | 'program' | 'concierge' | 'orders' | 'explore' | 'guide' | 'wifi' | 'help' | 'feedback'
export const ONBOARD_VIEWS: OnboardView[] = ['home', 'menu', 'program', 'concierge', 'orders', 'explore', 'guide', 'wifi', 'help', 'feedback']

export function isOnboardView(v: unknown): v is OnboardView {
  return typeof v === 'string' && (ONBOARD_VIEWS as string[]).includes(v)
}

export function onboardPath(
  code: string | null,
  opts: { view?: OnboardView; lang?: 'tr' | 'en' | null; extra?: Record<string, string> } = {},
): string {
  const base = code ? `/onboard/${encodeURIComponent(code)}` : '/onboard'
  const q = new URLSearchParams()
  if (opts.view && opts.view !== 'home') q.set('v', opts.view)
  if (opts.lang === 'en') q.set('lang', 'en')
  for (const [k, v] of Object.entries(opts.extra ?? {})) q.set(k, v)
  const s = q.toString()
  return s ? `${base}?${s}` : base
}

export function onboardOrderPath(code: string, orderId: string, token: string, lang?: 'tr' | 'en' | null): string {
  return `/onboard/${encodeURIComponent(code)}/siparis/${encodeURIComponent(orderId)}?k=${encodeURIComponent(token)}${lang === 'en' ? '&lang=en' : ''}`
}
