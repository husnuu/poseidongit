'use client'

import Image from 'next/image'
import { Alert } from '@/components/staff/staffUi'
import { urlFor } from '@/lib/sanity'
import type { AdminPhoto, AdminPostSummary } from '@/lib/blog/admin'
import type { BlogPhoto } from '@/lib/blog/photos'

export type BlogAdminData = {
  setupRequired: boolean
  posts: AdminPostSummary[]
  photos: AdminPhoto[]
  links: { href: string; label: string }[]
  auto: { enabled: boolean; reason: string | null; nextAt: string }
}

export function photoSrc(p: BlogPhoto, width: number): string {
  return p.asset ? urlFor({ _type: 'image', asset: { _type: 'reference', _ref: p.asset } }).width(width).auto('format').url() : p.src!
}

export function Thumb({ photo, sizes, className = '' }: { photo: BlogPhoto | null; sizes: string; className?: string }) {
  return (
    <span className={`relative block overflow-hidden rounded-md bg-[#eef0f3] ${className}`}>
      {photo && <Image src={photoSrc(photo, 640)} alt={photo.alt} fill sizes={sizes} className="object-cover" />}
    </span>
  )
}

export function fmtDay(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Istanbul' })
}

export function BlogSetupAlert({ show }: { show: boolean }) {
  if (!show) return null
  return (
    <Alert tone="warn">
      <p className="font-medium">Kurulum gerekli</p>
      <p className="mt-0.5">
        Supabase SQL Editor’de <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">docs/supabase-blog.sql</code> dosyasını bir kez çalıştırın. O zamana kadar
        yayındaki yazılar görünür, ama değişiklik kaydedilemez.
      </p>
    </Alert>
  )
}
