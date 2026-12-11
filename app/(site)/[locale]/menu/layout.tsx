import localFont from 'next/font/local'

/* Poppins dosyaları projede (app/fonts/poppins, OFL): latin + latin-ext, yani Türkçe harfler
 * (İ, Ğ, Ş) de Poppins ile çiziliyor. Build Google Fonts'a bağlı değil. */
const poppins = localFont({
  src: [
    { path: '../../../fonts/poppins/Poppins-400.woff2', weight: '400', style: 'normal' },
    { path: '../../../fonts/poppins/Poppins-500.woff2', weight: '500', style: 'normal' },
    { path: '../../../fonts/poppins/Poppins-600.woff2', weight: '600', style: 'normal' },
    { path: '../../../fonts/poppins/Poppins-700.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
})

export default function MenuLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${poppins.className} min-h-screen bg-white text-zinc-900 antialiased`}>
      {children}
    </div>
  )
}
