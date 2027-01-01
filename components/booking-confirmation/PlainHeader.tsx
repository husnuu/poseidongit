import Link from 'next/link'
import { client } from '@/lib/sanity'
import { siteSettingsLogoQuery } from '@/lib/queries'
import { getSiteName } from '@/lib/seo'
import styles from './Ticket.module.css'

/** Site menüsü bulunmayan sayfaların (ödeme sonucu, rezervasyon onayı ve yönetimi) üstündeki logo. */
export default async function PlainHeader({ href = '/' }: { href?: string }) {
  let logoUrl: string | null = null
  try {
    const row = await client.fetch<{ logo?: { url?: string | null } | null } | null>(siteSettingsLogoQuery)
    logoUrl = row?.logo?.url?.trim() || null
  } catch {
    // Logo alınamazsa site adı yazılır.
  }
  const name = getSiteName() || 'Poseidon'
  return (
    <header className={styles.plainHeader}>
      <Link href={href} aria-label={name}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logoUrl ? <img src={logoUrl} alt={name} /> : <strong>{name}</strong>}
      </Link>
    </header>
  )
}
