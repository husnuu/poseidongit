'use client'

import dynamic from 'next/dynamic'

/** Studio tarayıcıya özgü API'ler kullanır; sunucuda render edilmez, yalnızca /studio açılınca yüklenir. */
const StudioApp = dynamic(() => import('./StudioApp'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[100dvh] items-center justify-center bg-white text-sm text-[#646b75]">Studio yükleniyor…</div>
  ),
})

export default function StudioRoot() {
  return <StudioApp />
}
