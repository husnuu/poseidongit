/** Müşteriye gösterilen destek telefonu ve e-postası (e-postalar ve bilet ekranları). */
export function supportContact(): { phone: string; email: string } {
  return {
    phone: process.env.SUPPORT_PHONE?.trim() || '+90 533 417 36 56',
    email: process.env.SUPPORT_EMAIL?.trim() || 'turkeycesme@hotmail.com',
  }
}

/** Yardım satırı: telefon, e-posta ve hazır mesajlı WhatsApp bağlantısı. */
export function helpContactFor(message: string): { phone: string; email: string; whatsappHref: string } {
  const { phone, email } = supportContact()
  const shown = process.env.NEXT_PUBLIC_SUPPORT_PHONE?.trim() || phone
  const whatsapp = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() || phone).replace(/\D/g, '')
  return { phone: shown, email, whatsappHref: `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}` }
}
