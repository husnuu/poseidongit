import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'Check-in',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#2168b8' }

export default function CheckinLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
