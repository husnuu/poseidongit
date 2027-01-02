/**
 * GET /api/cron/blog — haftalık otomatik blog yazısı (lib/blog/autopilot.ts).
 *
 * Her gün çalışır ama yalnızca son yazının üzerinden bir hafta geçtiyse yeni yazı
 * yayınlar; böylece başarısız olan bir hafta ertesi gün kendiliğinden tamamlanır.
 *
 * Tetikleme: Vercel Cron (vercel.json) veya elle:
 *   GET …/api/cron/blog?dry=1    üretir, yayınlamaz, yazıyı döndürür
 *   GET …/api/cron/blog?force=1  haftanın dolmasını beklemez
 *   Authorization: Bearer CRON_SECRET
 */
import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { BLOG_TAG } from '@/lib/blog/constants'
import { notifyBlogFailure, runBlogAutopilot } from '@/lib/blog/autopilot'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 300

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim()
  // Görev ücretli API kullanıp siteye yayın yaptığı için üretimde secret zorunlu.
  if (!secret) return process.env.NODE_ENV !== 'production'
  return request.headers.get('authorization') === `Bearer ${secret}`
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const q = request.nextUrl.searchParams
  const dryRun = q.get('dry') === '1'
  try {
    const result = await runBlogAutopilot({ dryRun, force: dryRun || q.get('force') === '1' })
    if (result.status === 'published') revalidateTag(BLOG_TAG)
    return NextResponse.json({ ok: true, ...result })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    console.error('[cron/blog]', e)
    if (!dryRun) await notifyBlogFailure(message)
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}
