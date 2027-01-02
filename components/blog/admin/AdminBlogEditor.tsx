'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Bold, ExternalLink, Heading2, Heading3, ImagePlus, Lightbulb, Link2, List, ListOrdered, type LucideIcon } from 'lucide-react'
import BlogBody from '@/components/blog/BlogBody'
import { Alert, Section, Segmented, StatusDot, ui } from '@/components/staff/staffUi'
import { adminFetch, useAdminData } from '@/components/onboard/admin/adminShared'
import type { AdminPhoto, AdminPost, AdminPostFields, SaveAction } from '@/lib/blog/admin'
import { BLOG_AUTHOR, BLOG_CATEGORIES } from '@/lib/blog/constants'
import { bodyToPortableText, wordCount } from '@/lib/blog/richText'
import PhotoPicker from './PhotoPicker'
import { BlogSetupAlert, Thumb, type BlogAdminData } from './shared'

const EMPTY: AdminPostFields = { title: '', slug: '', excerpt: '', body: '', cover: '', category: BLOG_CATEGORIES[0], tags: [], metaTitle: '', metaDescription: '', author: BLOG_AUTHOR }

const toFields = ({ title, slug, excerpt, body, cover, category, tags, metaTitle, metaDescription, author }: AdminPost): AdminPostFields => ({
  title,
  slug,
  excerpt,
  body,
  cover,
  category,
  tags,
  metaTitle,
  metaDescription,
  author,
})

const area = `${ui.input} h-auto resize-y py-2.5 leading-relaxed`

function Counter({ value, ideal }: { value: string; ideal: string }) {
  return (
    <span className="mt-1 block text-[13px] text-[#646b75]">
      {value.trim().length} karakter, ideali {ideal}
    </span>
  )
}

export default function AdminBlogEditor({ slug }: { slug: string | null }) {
  const router = useRouter()
  const lib = useAdminData<BlogAdminData>('/api/admin/blog')
  const loaded = useAdminData<{ post: AdminPost }>(slug ? `/api/admin/blog/${encodeURIComponent(slug)}` : null)
  const [post, setPost] = useState<AdminPost | null>(null)
  const [f, setF] = useState<AdminPostFields>(EMPTY)
  const [tagText, setTagText] = useState('')
  const [dirty, setDirty] = useState(false)
  const [view, setView] = useState<'write' | 'preview'>('write')
  const [picker, setPicker] = useState<'cover' | 'body' | null>(null)
  const [link, setLink] = useState<{ text: string; href: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'bad' | 'info'; text: string } | null>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  /** İmleç, fotoğraf ya da bağlantı penceresi açılınca kaybolmasın. */
  const selection = useRef<[number, number]>([0, 0])

  const initial = loaded.data?.post
  useEffect(() => {
    if (!initial) return
    setPost(initial)
    setF(toFields(initial))
    setTagText(initial.tags.join(', '))
  }, [initial])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const photos = useMemo(() => lib.data?.photos ?? [], [lib.data])
  const photoMap = useMemo(() => Object.fromEntries(photos.map((p) => [p.key, p])) as Record<string, AdminPhoto>, [photos])
  const preview = useMemo(() => (view === 'preview' ? bodyToPortableText(f.body, photoMap) : []), [view, f.body, photoMap])
  const closePicker = useCallback(() => setPicker(null), [])

  function set<K extends keyof AdminPostFields>(key: K, value: AdminPostFields[K]) {
    setF((s) => ({ ...s, [key]: value }))
    setDirty(true)
  }

  // ── Yazı araçları ──
  const remember = () => {
    const el = bodyRef.current
    if (el) selection.current = [el.selectionStart, el.selectionEnd]
  }

  function replaceBody(start: number, end: number, text: string, caret: [number, number]) {
    set('body', f.body.slice(0, start) + text + f.body.slice(end))
    requestAnimationFrame(() => {
      const el = bodyRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(...caret)
      selection.current = caret
    })
  }

  /** Seçili satırların başına işaret koyar; hepsinde varsa kaldırır. */
  function toggleLines(mark: string) {
    remember()
    const [a, b] = selection.current
    const start = f.body.lastIndexOf('\n', a - 1) + 1
    const nl = f.body.indexOf('\n', b)
    const end = nl === -1 ? f.body.length : nl
    const lines = f.body.slice(start, end).split('\n')
    const numbered = mark === '1. '
    const has = (l: string) => (numbered ? /^\d+\. /.test(l) : l.startsWith(mark))
    const strip = (l: string) => l.replace(/^(#{2,3} |- |> |\d+\. )/, '')
    const off = lines.every(has)
    const text = lines.map((l, i) => (off ? strip(l) : `${numbered ? `${i + 1}. ` : mark}${strip(l)}`)).join('\n')
    replaceBody(start, end, text, [start + text.length, start + text.length])
  }

  function bold() {
    remember()
    const [a, b] = selection.current
    const inner = f.body.slice(a, b) || 'kalın yazı'
    replaceBody(a, b, `**${inner}**`, [a + 2, a + 2 + inner.length])
  }

  /** Fotoğraf kendi satırında durur. */
  function insertPhoto(p: AdminPhoto) {
    const [, b] = selection.current
    const nl = f.body.indexOf('\n', b)
    const at = nl === -1 ? f.body.length : nl
    const text = `${at > 0 ? '\n' : ''}![[${p.key}]]`
    replaceBody(at, at, text, [at + text.length, at + text.length])
  }

  function openLink() {
    remember()
    setLink({ text: f.body.slice(...selection.current).replace(/\n/g, ' '), href: '' })
  }

  function insertLink() {
    if (!link) return
    const [a, b] = selection.current
    const text = `[${link.text.trim().replace(/[[\]]/g, '')}](${link.href.trim().replace(/\s/g, '').replace(/\(/g, '%28').replace(/\)/g, '%29')})`
    setLink(null)
    replaceBody(a, b, text, [a + text.length, a + text.length])
  }

  // ── Kaydetme ──
  async function save(action: SaveAction) {
    setBusy(action)
    setNotice(null)
    const key = post?.slug ?? null
    const body = { ...f, tags: tagText.split(',').map((t) => t.trim()).filter(Boolean), action }
    const r = await adminFetch<{ post: AdminPost }>(key ? `/api/admin/blog/${encodeURIComponent(key)}` : '/api/admin/blog', { method: key ? 'PUT' : 'POST', body })
    setBusy(null)
    if (!r.ok) {
      setNotice({ tone: 'bad', text: r.error === 'Yetkisiz' ? 'Oturum süresi doldu. Başka bir sekmede yeniden giriş yapıp tekrar kaydedin; yazdıklarınız burada duruyor.' : r.error })
      return
    }
    const saved = r.data.post
    setPost(saved)
    setF(toFields(saved))
    setTagText(saved.tags.join(', '))
    setDirty(false)
    setNotice({
      tone: 'info',
      text: action === 'publish' ? 'Yazı yayında.' : action === 'unpublish' ? 'Yazı siteden kaldırıldı, taslak olarak duruyor.' : saved.status === 'published' ? 'Değişiklik sitede.' : 'Taslak kaydedildi.',
    })
    // Adres çubuğu yeni adrese geçer; sayfa yeniden yüklenmez, imleç kaybolmaz.
    if (saved.slug !== key) window.history.replaceState(null, '', `/admin/blog/${saved.slug}`)
  }

  async function remove() {
    if (!post || !window.confirm(`“${post.title}” silinsin mi? Bu işlem geri alınamaz.`)) return
    setBusy('delete')
    const r = await adminFetch(`/api/admin/blog/${encodeURIComponent(post.slug)}`, { method: 'DELETE' })
    setBusy(null)
    if (!r.ok) return setNotice({ tone: 'bad', text: r.error })
    setDirty(false)
    router.push('/admin/blog')
  }

  const live = post?.status === 'published'
  const words = wordCount(f.body)
  const ready = !slug || !!post
  const setup = !!lib.data?.setupRequired
  const disabled = busy !== null || setup

  const TOOLS: { label: string; icon: LucideIcon; run: () => void }[] = [
    { label: 'Ara başlık', icon: Heading2, run: () => toggleLines('## ') },
    { label: 'Alt başlık', icon: Heading3, run: () => toggleLines('### ') },
    { label: 'Kalın', icon: Bold, run: bold },
    { label: 'Liste', icon: List, run: () => toggleLines('- ') },
    { label: 'Numaralı liste', icon: ListOrdered, run: () => toggleLines('1. ') },
    { label: 'Öneri kutusu', icon: Lightbulb, run: () => toggleLines('> ') },
    { label: 'Bağlantı', icon: Link2, run: openLink },
    {
      label: 'Fotoğraf',
      icon: ImagePlus,
      run: () => {
        remember()
        setPicker('body')
      },
    },
  ]

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 sm:px-8">
      <div className="sticky top-14 z-30 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#e9ebee] bg-white px-4 py-3 sm:-mx-8 sm:px-8 md:top-0">
        <div className="flex items-center gap-3">
          <Link href="/admin/blog" className={ui.btnGhost} onClick={(e) => dirty && !window.confirm('Kaydedilmemiş değişiklikler silinecek. Çıkılsın mı?') && e.preventDefault()}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Yazılar
          </Link>
          {ready && <StatusDot tone={live ? 'good' : 'warn'}>{live ? 'Yayında' : post ? 'Taslak' : 'Yeni yazı'}</StatusDot>}
          {dirty && <span className="hidden text-[13px] text-[#646b75] sm:inline">Kaydedilmedi</span>}
        </div>
        <div className="flex items-center gap-2">
          {live && (
            <a href={`/blog/${post.slug}`} target="_blank" rel="noopener noreferrer" className={ui.iconBtn} aria-label="Sitede aç" title="Sitede aç">
              <ExternalLink className="h-[18px] w-[18px]" aria-hidden />
            </a>
          )}
          {!live && (
            <button type="button" className={ui.btnSecondary} disabled={disabled || !ready} onClick={() => save('save')}>
              {busy === 'save' ? 'Kaydediliyor…' : 'Taslak kaydet'}
            </button>
          )}
          <button type="button" className={ui.btnPrimary} disabled={disabled || !ready} onClick={() => save(live ? 'save' : 'publish')}>
            {live ? (busy === 'save' ? 'Kaydediliyor…' : 'Güncelle') : busy === 'publish' ? 'Yayınlanıyor…' : 'Yayınla'}
          </button>
        </div>
      </div>

      <div className="space-y-4 pt-5" aria-live="polite">
        <BlogSetupAlert show={setup} />
        {(loaded.error || lib.error) && <Alert>{loaded.error ?? lib.error}</Alert>}
        {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      </div>

      {!ready ? (
        !loaded.error && <p className="py-10 text-center text-[14px] text-[#646b75]">Yükleniyor…</p>
      ) : (
        <div className="space-y-8 pt-5">
          <div className="space-y-5">
            <label className="block">
              <span className={ui.label}>Başlık</span>
              <input className={`${ui.input} h-12 text-[17px] font-semibold`} value={f.title} maxLength={200} onChange={(e) => set('title', e.target.value)} />
            </label>
            <label className="block">
              <span className={ui.label}>Kısa özet</span>
              <textarea className={area} rows={3} maxLength={400} value={f.excerpt} onChange={(e) => set('excerpt', e.target.value)} />
              <Counter value={f.excerpt} ideal="120-240" />
            </label>
            <div>
              <span className={ui.label}>Kapak fotoğrafı</span>
              <div className="flex items-center gap-4">
                <Thumb photo={photoMap[f.cover] ?? null} sizes="192px" className="aspect-[3/2] w-40 shrink-0 sm:w-48" />
                <div>
                  <button type="button" className={ui.btnSecondary} onClick={() => setPicker('cover')}>
                    {f.cover ? 'Değiştir' : 'Fotoğraf seç'}
                  </button>
                  {photoMap[f.cover] && <p className="mt-2 text-[13px] text-[#646b75]">{photoMap[f.cover].alt}</p>}
                </div>
              </div>
            </div>
          </div>

          <Section
            title="Yazı"
            aside={
              <Segmented<'write' | 'preview'>
                fit
                size="sm"
                value={view}
                onChange={setView}
                options={[
                  { value: 'write', label: 'Yaz' },
                  { value: 'preview', label: 'Önizleme' },
                ]}
              />
            }
          >
            {view === 'write' ? (
              <div>
                <div className="flex flex-wrap gap-1 rounded-t-md border border-b-0 border-[#d4d8dd] bg-[#fbfbfc] p-1.5" role="toolbar" aria-label="Yazı araçları">
                  {TOOLS.map(({ label, icon: Icon, run }) => (
                    <button key={label} type="button" className={`${ui.btnGhost} !px-2.5`} title={label} aria-label={label} onMouseDown={(e) => e.preventDefault()} onClick={run}>
                      <Icon className="h-[18px] w-[18px]" aria-hidden />
                      <span className="hidden xl:inline">{label.replace(/^(Numaralı|Öneri) .*/, '$1')}</span>
                    </button>
                  ))}
                </div>
                {link && (
                  <form
                    className="flex flex-wrap items-end gap-3 border border-b-0 border-[#d4d8dd] p-3"
                    onSubmit={(e) => {
                      e.preventDefault()
                      insertLink()
                    }}
                  >
                    <label className="min-w-[160px] flex-1">
                      <span className={ui.label}>Görünen yazı</span>
                      <input className={ui.input} autoFocus={!link.text} required value={link.text} onChange={(e) => setLink({ ...link, text: e.target.value })} />
                    </label>
                    <label className="min-w-[200px] flex-[2]">
                      <span className={ui.label}>Gideceği sayfa</span>
                      <input
                        className={ui.input}
                        autoFocus={!!link.text}
                        required
                        list="blog-links"
                        pattern="(/|https?://).*"
                        title="Listeden seçin ya da https:// ile başlayan bir adres yazın"
                        placeholder="Listeden seçin ya da https://…"
                        value={link.href}
                        onChange={(e) => setLink({ ...link, href: e.target.value })}
                      />
                      <datalist id="blog-links">
                        {lib.data?.links.map((l) => (
                          <option key={l.href} value={l.href}>
                            {l.label}
                          </option>
                        ))}
                      </datalist>
                    </label>
                    <button type="submit" className={ui.btnPrimary}>
                      Ekle
                    </button>
                    <button type="button" className={ui.btnSecondary} onClick={() => setLink(null)}>
                      Vazgeç
                    </button>
                  </form>
                )}
                <textarea
                  ref={bodyRef}
                  aria-label="Yazı"
                  className={`${area} min-h-[460px] rounded-t-none`}
                  value={f.body}
                  onBlur={remember}
                  onChange={(e) => set('body', e.target.value)}
                  placeholder="Her paragrafı yeni satıra yazın."
                />
                <span className="mt-1 block text-[13px] text-[#646b75]">
                  {words} kelime, ideali 600-1000. ![[…]] satırları fotoğraftır; nasıl göründüğüne Önizleme’den bakın.
                </span>
              </div>
            ) : (
              <div className="mx-auto max-w-[720px] py-2" data-testid="blog-preview">
                {preview.length ? <BlogBody content={preview} locale="tr" /> : <p className="py-8 text-center text-[14px] text-[#646b75]">Henüz yazı yok.</p>}
              </div>
            )}
          </Section>

          <Section title="Ayrıntılar">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block">
                <span className={ui.label}>Kategori</span>
                <select className={ui.input} value={f.category} onChange={(e) => set('category', e.target.value)}>
                  {[...new Set([...BLOG_CATEGORIES, f.category])].filter(Boolean).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={ui.label}>Yazar</span>
                <input className={ui.input} value={f.author} maxLength={80} onChange={(e) => set('author', e.target.value)} />
              </label>
              <label className="block sm:col-span-2">
                <span className={ui.label}>Etiketler (virgülle ayırın)</span>
                <input
                  className={ui.input}
                  value={tagText}
                  onChange={(e) => {
                    setTagText(e.target.value)
                    setDirty(true)
                  }}
                />
              </label>
            </div>
          </Section>

          <Section title="Google’da görünüm">
            <div className="space-y-5">
              <label className="block">
                <span className={ui.label}>Google başlığı</span>
                <input className={ui.input} value={f.metaTitle} maxLength={120} placeholder={f.title || 'Boş kalırsa yazının başlığı kullanılır'} onChange={(e) => set('metaTitle', e.target.value)} />
                <Counter value={f.metaTitle || f.title} ideal="en fazla 60" />
              </label>
              <label className="block">
                <span className={ui.label}>Google açıklaması</span>
                <textarea className={area} rows={2} maxLength={300} value={f.metaDescription} placeholder={f.excerpt || 'Boş kalırsa kısa özet kullanılır'} onChange={(e) => set('metaDescription', e.target.value)} />
                <Counter value={f.metaDescription || f.excerpt} ideal="120-155" />
              </label>
              <label className="block">
                <span className={ui.label}>Yazının adresi</span>
                <input className={ui.input} value={f.slug} disabled={post?.slugLocked} placeholder="Boş kalırsa başlıktan oluşur" onChange={(e) => set('slug', e.target.value)} />
                <span className="mt-1 block text-[13px] text-[#646b75]">
                  {post?.slugLocked ? 'Yayınlanan yazının adresi değişmez; Google’daki ve paylaşılan bağlantılar çalışmaya devam eder.' : `/blog/${f.slug || '…'}`}
                </span>
              </label>
            </div>
          </Section>

          {post && (
            <div className="flex flex-wrap gap-2 border-t border-[#e9ebee] pt-6">
              {live && (
                <button type="button" className={ui.btnSecondary} disabled={disabled} onClick={() => save('unpublish')}>
                  {busy === 'unpublish' ? 'Kaldırılıyor…' : 'Yayından kaldır'}
                </button>
              )}
              <button type="button" className={`${ui.btnSecondary} text-rose-600`} disabled={disabled} onClick={remove}>
                {busy === 'delete' ? 'Siliniyor…' : 'Yazıyı sil'}
              </button>
            </div>
          )}
        </div>
      )}

      {picker && (
        <PhotoPicker
          title={picker === 'cover' ? 'Kapak fotoğrafı seç' : 'Yazıya fotoğraf ekle'}
          photos={photos}
          onClose={closePicker}
          onUploaded={(p) => lib.setData((d) => (d ? { ...d, photos: [p, ...d.photos] } : d))}
          onPick={(p) => {
            setPicker(null)
            if (picker === 'cover') set('cover', p.key)
            else insertPhoto(p)
          }}
        />
      )}
    </div>
  )
}
