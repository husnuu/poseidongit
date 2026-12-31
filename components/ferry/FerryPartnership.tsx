import Image from 'next/image'
import type { SiteLocale } from '@/lib/i18n/config'

/** Feribot hat sayfaları: satış ortaklığı metni + Hantal Turizm (TÜRSAB 18888) × Turyol logoları.
    Logolar public/partners altında. TÜRSAB ile belge no arasında bölünmez boşluk var. */
const TEXT: Record<SiteLocale, string> = {
  tr: 'Çeşme, Ayvalık, Aliağa ve Bodrum’dan Sakız, Midilli ve Kos’a feribot biletinizi kolayca alın. Feribot seferleri satışı, TÜRSAB 18888 belge numaralı Hantal Turizm ve Turyol ortaklığıyla yapılmaktadır.',
  en: 'Book your ferry ticket from Çeşme, Ayvalık, Aliağa and Bodrum to Chios, Lesvos and Kos. Ferry tickets are sold in partnership between Hantal Turizm (TÜRSAB licence no. 18888) and Turyol.',
  de: 'Fährtickets von Çeşme, Ayvalık, Aliağa und Bodrum nach Chios, Lesbos und Kos ganz einfach buchen. Der Verkauf der Fährtickets erfolgt in Partnerschaft zwischen Hantal Turizm (TÜRSAB-Lizenz Nr. 18888) und Turyol.',
  ru: 'Билеты на паром из Чешме, Айвалыка, Алиаги и Бодрума на Хиос, Лесбос и Кос. Билеты на паромы продаются в партнёрстве компаний Hantal Turizm (лицензия TÜRSAB № 18888) и Turyol.',
}

export default function FerryPartnership({ locale }: { locale: SiteLocale }) {
  return (
    <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex flex-shrink-0 items-center gap-5">
        <Image
          src="/partners/hantal-turizm.svg"
          alt="Hantal Turizm"
          width={712}
          height={272}
          className="h-9 w-auto"
        />
        <span className="h-10 w-px bg-zinc-200" aria-hidden />
        {/* Kaynak zaten küçük (150×127); optimizer küçültüp bulanıklaştırmasın. */}
        <Image
          src="/partners/turyol.png"
          alt="Turyol"
          width={150}
          height={127}
          unoptimized
          className="h-12 w-auto"
        />
      </div>
      <p className="m-0 text-[15px] font-medium leading-relaxed text-[#58595b]">{TEXT[locale] ?? TEXT.tr}</p>
    </div>
  )
}
