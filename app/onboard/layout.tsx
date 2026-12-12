import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'

/* Poppins: QR menüyle aynı arayüz yazısı. Source Serif 4: karşılama ve koy başlıkları. */
const poppins = localFont({
  src: [
    { path: '../fonts/poppins/Poppins-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/poppins/Poppins-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/poppins/Poppins-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/poppins/Poppins-700.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
})

const serif = localFont({
  src: [{ path: '../fonts/source-serif-4/SourceSerif4-latin-var.woff2', weight: '400 700', style: 'normal' }],
  display: 'swap',
  variable: '--font-onboard-display',
})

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
.font-onboard-display{font-family:var(--font-onboard-display),Georgia,serif;font-optical-sizing:auto}
@keyframes onboardIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes onboardSheet{from{transform:translateY(24px);opacity:.6}to{transform:none;opacity:1}}
@keyframes onboardZoom{from{transform:scale(1.08)}to{transform:scale(1)}}
`

export default function OnboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${poppins.className} ${serif.variable} min-h-[100dvh] bg-[#f6f8fb] text-[#0b1b33] antialiased`}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {children}
    </div>
  )
}
