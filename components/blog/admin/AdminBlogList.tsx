'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ExternalLink, Plus } from 'lucide-react'
import { Alert, PageHeader, Section, Segmented, StatusDot, ui } from '@/components/staff/staffUi'
import { useAdminData } from '@/components/onboard/admin/adminShared'
import { BlogSetupAlert, Thumb, fmtDay, type BlogAdminData } from './shared'

type Filter = 'all' | 'published' | 'draft'

export default function AdminBlogList() {
  const q = useAdminData<BlogAdminData>('/api/admin/blog')
  const [filter, setFilter] = useState<Filter>('all')
  const data = q.data
  const posts = useMemo(() => (data?.posts ?? []).filter((p) => filter === 'all' || p.status === filter), [data, filter])

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Blog yazıları"
        subtitle="En yeni 5 yazı ana sayfada kendiliğinden öne çıkar."
        right={
          <Link href="/admin/blog/yeni" className={ui.btnPrimary}>
            <Plus className="h-4 w-4" aria-hidden />
            Yeni yazı
          </Link>
        }
      />
      <BlogSetupAlert show={!!data?.setupRequired} />
      {q.error && <Alert>{q.error}</Alert>}

      {data && (
        <p className="border-y border-[#e9ebee] py-4 text-[14px] text-[#3b4149]" data-testid="auto-status">
          <StatusDot tone={data.auto.enabled ? 'good' : 'muted'}>{data.auto.enabled ? 'Haftalık otomatik yazı açık' : 'Haftalık otomatik yazı kapalı'}</StatusDot>
          <span className="ml-3 text-[#646b75]">
            {data.auto.enabled
              ? `Sıradaki yazı ${fmtDay(data.auto.nextAt)} günü hazırlanıp yayınlanır.`
              : data.setupRequired
                ? 'Kurulumdan sonra başlar.'
                : data.auto.reason}
          </span>
        </p>
      )}

      <Section
        first
        title="Yazılar"
        aside={
          <Segmented<Filter>
            fit
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Tümü' },
              { value: 'published', label: 'Yayında' },
              { value: 'draft', label: 'Taslak' },
            ]}
          />
        }
      >
        {posts.length === 0 ? (
          <p className="border-y border-[#e9ebee] py-8 text-center text-[14px] text-[#646b75]">{data ? 'Burada yazı yok.' : q.error ? '' : 'Yükleniyor…'}</p>
        ) : (
          <ul className="divide-y divide-[#eef0f2] border-y border-[#e9ebee]" data-testid="blog-list">
            {posts.map((p) => (
              <li key={p.slug} className="flex items-center gap-4 py-3.5">
                <Link href={`/admin/blog/${p.slug}`} className="group flex min-w-0 flex-1 items-center gap-4">
                  <Thumb photo={p.cover} sizes="96px" className="h-14 w-20 shrink-0 sm:h-16 sm:w-24" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[15px] font-medium leading-snug text-[#16191d] group-hover:text-primary">{p.title}</span>
                    <span className="mt-1 block text-[13px] text-[#646b75]">
                      {[p.publishedAt ? fmtDay(p.publishedAt) : 'Henüz yayınlanmadı', p.category, `${p.words} kelime`, p.origin === 'auto' ? 'otomatik' : ''].filter(Boolean).join(' · ')}
                    </span>
                    <span className="mt-1 block sm:hidden">
                      <StatusDot tone={p.status === 'published' ? 'good' : 'warn'}>{p.status === 'published' ? 'Yayında' : 'Taslak'}</StatusDot>
                    </span>
                  </span>
                </Link>
                <span className="hidden w-24 shrink-0 sm:block">
                  <StatusDot tone={p.status === 'published' ? 'good' : 'warn'}>{p.status === 'published' ? 'Yayında' : 'Taslak'}</StatusDot>
                </span>
                {p.status === 'published' ? (
                  <a href={`/blog/${p.slug}`} target="_blank" rel="noopener noreferrer" className={ui.iconBtn} aria-label="Sitede aç" title="Sitede aç">
                    <ExternalLink className="h-[18px] w-[18px]" aria-hidden />
                  </a>
                ) : (
                  <span className="w-9" aria-hidden />
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
