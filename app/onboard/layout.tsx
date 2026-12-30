import type { Metadata, Viewport } from 'next'

/** Poseidon Onboard: yalnızca teknede okutulan QR kodlarla açılır; arama motorlarına kapalı. */
export const metadata: Metadata = {
  title: 'Poseidon Onboard',
  description: 'Poseidon dijital yolcu portalı',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
  appleWebApp: { capable: true, title: 'Poseidon', statusBarStyle: 'black-translucent' },
}

export const viewport: Viewport = {
  themeColor: '#0b2545',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

const css = `
/* Sitenin başlık yazısı (Plus Jakarta Sans, kök layout'taki --font-jakarta). */
.font-onboard-display{font-family:var(--font-family-title);font-weight:800}
@keyframes onboardIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes onboardSheet{from{transform:translateY(24px);opacity:.6}to{transform:none;opacity:1}}
@keyframes onboardZoom{from{transform:scale(1.08)}to{transform:scale(1)}}
`

export default function OnboardLayout({ children }: { children: React.ReactNode }) {
  return (
    /* siteFontScope: sitenin yazı tipi (Plus Jakarta Sans), menü ve rezervasyon sayfalarıyla aynı. */
    <div className="siteFontScope min-h-[100dvh] bg-white text-[#131719] antialiased">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {children}
    </div>
  )
}
