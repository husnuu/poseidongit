'use client'

import { Studio } from 'sanity'
import config from '@/sanity.config'

/** Yerel `npm run studio` aynı ayarı kökte kullanır; site içinde adresler /studio altında. */
const embeddedConfig = { ...config, basePath: '/studio' }

export default function StudioApp() {
  return (
    <div
      style={{
        height: '100vh',
        maxHeight: '100dvh',
        overflow: 'auto',
        overscrollBehavior: 'none',
        WebkitFontSmoothing: 'antialiased',
      }}
    >
      <Studio config={embeddedConfig} unstable_globalStyles />
    </div>
  )
}
