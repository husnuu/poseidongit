import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'Sipariş ekranı',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#ffffff' }

export default function SiparisLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
