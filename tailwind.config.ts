import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Poseidon ana lacivert/mavi — önceden admin panelinde ~60 yerde
        // #2168b8 olarak tekrar tekrar yazılıyordu. Artık tek bir token:
        // globals.css'teki gerçek --primary CSS değişkenine referans verir,
        // böylece marka rengi tek bir yerden değişebilir.
        // Opaklıklı kullanım (bg-primary/10, border-primary/20 …) için --primary-rgb;
        // düz bg-primary / text-primary çıktısı eskisi gibi var(--primary) kalır.
        primary: (({ opacityValue }: { opacityValue?: string }) =>
          opacityValue !== undefined && /^(0?\.\d+|0|1)$/.test(String(opacityValue)) && Number(opacityValue) < 1
            ? `rgba(var(--primary-rgb), ${opacityValue})`
            : 'var(--primary)') as unknown as string,
        'primary-dark': '#1b5697',
      },
    },
  },
  plugins: [],
}
export default config
