import { MessageCircle, ShipWheel, Ticket } from 'lucide-react'
import OptionCards from '@/components/ui/OptionCards'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { getAboutPageUiStrings } from '@/lib/i18n/strings/aboutPage'

const icon = { size: 26, strokeWidth: 1.75, 'aria-hidden': true } as const

/** Sayfa sonu: tekne turları, yat kiralama ve iletişim kutuları (hakkımızda, koylar). */
export default function NextSteps({ locale, heading, text }: { locale: SiteLocale; heading: string; text: string }) {
  const ui = getAboutPageUiStrings(locale)
  return (
    <OptionCards
      id="next-steps"
      heading={heading}
      text={text}
      options={[
        { icon: <Ticket {...icon} />, title: ui.optionToursTitle, text: ui.optionToursText, href: withLocalePath(locale, '/turlar') },
        { icon: <ShipWheel {...icon} />, title: ui.optionYachtsTitle, text: ui.optionYachtsText, href: withLocalePath(locale, '/yat-kiralama') },
        { icon: <MessageCircle {...icon} />, title: ui.heroCtaContact, text: ui.optionContactText, href: withLocalePath(locale, '/iletisim') },
      ]}
    />
  )
}
