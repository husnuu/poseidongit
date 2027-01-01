import { Mail, Phone } from 'lucide-react'
import OptionCards, { type OptionCard } from '@/components/ui/OptionCards'
import WhatsappGlyph from '@/components/ui/WhatsappGlyph'
import { buildWhatsAppHref } from '@/lib/buildWhatsAppHref'
import { displayPhone } from '@/lib/displayPhone'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { getHelpCenterUiStrings } from '@/lib/i18n/strings/helpCenter'
import { helpContactQuery } from '@/lib/queries'
import { client } from '@/lib/sanity'
import styles from './HelpCenter.module.css'

type HelpContactData = { phone?: string | null; whatsapp?: string | null; businessHours?: string | null }

/** Yardım sayfalarının sonu: WhatsApp, telefon ve iletişim formu (numaralar iletişim sayfasının verisinden). */
export default async function HelpContact({ locale }: { locale: SiteLocale }) {
  const ui = getHelpCenterUiStrings(locale)
  const data = await client.fetch<HelpContactData | null>(helpContactQuery)
  const whatsappHref = buildWhatsAppHref(data?.whatsapp)
  const phone = data?.phone?.trim()
  const hours = data?.businessHours?.trim()

  const options: OptionCard[] = []
  if (whatsappHref) {
    options.push({
      icon: <WhatsappGlyph size={26} className={styles.whatsapp} />,
      title: ui.contactWhatsappTitle,
      text: ui.contactWhatsappText,
      href: whatsappHref,
      external: true,
    })
  }
  if (phone) {
    options.push({
      icon: <Phone size={26} strokeWidth={1.75} aria-hidden />,
      title: ui.contactPhoneTitle,
      text: displayPhone(phone),
      href: `tel:${phone.replace(/\s/g, '')}`,
    })
  }
  options.push({
    icon: <Mail size={26} strokeWidth={1.75} aria-hidden />,
    title: ui.contactFormTitle,
    text: ui.contactFormText,
    href: withLocalePath(locale, '/iletisim'),
  })

  return (
    <OptionCards
      id="help-contact"
      heading={ui.supportHeading}
      text={hours ? ui.supportHours(hours) : ui.supportBody}
      options={options}
    />
  )
}
