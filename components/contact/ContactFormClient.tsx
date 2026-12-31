'use client'

import dynamic from 'next/dynamic'
import type { ContactFormProps } from '@/components/contact/ContactForm'

const ContactForm = dynamic(() => import('@/components/contact/ContactForm'), {
  ssr: false,
  // Form yüklenene kadar yerini tutar; sayfa zıplamaz.
  loading: () => <div className="min-h-[520px]" aria-hidden />,
})

export default function ContactFormClient(props: ContactFormProps) {
  return <ContactForm {...props} />
}
