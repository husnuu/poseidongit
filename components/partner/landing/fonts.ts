import localFont from 'next/font/local'

/** Partner tanıtım/giriş sayfasının başlık yazı tipi (yalnızca /partner/giris'te yüklenir).
 * Dosyalar projede (app/fonts/source-serif-4, OFL): latin + latin-ext tek dosyada, ağırlık 200–900. */
const partnerSerif = localFont({
  src: [
    { path: '../../../app/fonts/source-serif-4/SourceSerif4-latin-var.woff2', weight: '200 900', style: 'normal' },
    { path: '../../../app/fonts/source-serif-4/SourceSerif4-Italic-latin-var.woff2', weight: '200 900', style: 'italic' },
  ],
  display: 'swap',
})

export const SERIF = partnerSerif.className
