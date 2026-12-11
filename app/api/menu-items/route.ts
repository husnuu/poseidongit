/**
 * GET /api/menu-items?locale=tr
 * Tekne barı menüsü — rezervasyon onay sayfasındaki "Bar menüsünü gör" popup'ı
 * istemci tarafında bu endpoint'ten veri çeker (bkz. components/booking-confirmation/BarMenuModal.tsx).
 * /menu sayfasıyla aynı Sanity sorgusunu kullanır.
 */
import { NextRequest, NextResponse } from 'next/server'
import { client } from '@/lib/sanity'
import { menuItemsQuery } from '@/lib/queries'
import type { SiteLocale } from '@/lib/i18n/config'
import { isSiteLocale } from '@/lib/i18n/config'
import { mapMenuItem, type MenuItemRaw } from '@/lib/menu/mapMenuItem'

export const revalidate = 60

export async function GET(request: NextRequest) {
  try {
    const loc = request.nextUrl.searchParams.get('locale')?.trim() ?? 'tr'
    const locale: SiteLocale = isSiteLocale(loc) ? loc : 'tr'

    let raw: MenuItemRaw[] = []
    try {
      raw = await client.fetch<MenuItemRaw[]>(menuItemsQuery)
    } catch {
      raw = []
    }
    const items = await Promise.all((raw ?? []).map((r) => mapMenuItem(r, locale)))

    return NextResponse.json(
      { items },
      { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' } }
    )
  } catch (e) {
    console.error('[menu-items]', e)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}
