import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'

/* Mevcut /menu sayfasıyla aynı yazı tipi (app/fonts/poppins, latin + latin-ext). */
const poppins = localFont({
  src: [
    { path: '../fonts/poppins/Poppins-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/poppins/Poppins-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/poppins/Poppins-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/poppins/Poppins-700.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
})

/** QR menü (/q/<kod>): yalnızca teknede okutulan kodlarla açılır; arama motorlarına kapalı. */
export const metadata: Metadata = {
  title: 'Menü ve sipariş · Poseidon',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1 }

export default function QrLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${poppins.className} min-h-[100dvh] bg-white text-zinc-900 antialiased`}>{children}</div>
}
