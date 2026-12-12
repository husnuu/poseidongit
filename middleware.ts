import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { ADMIN_SESSION_COOKIE } from '@/lib/adminSessionConstants'
import { verifyAdminSessionTokenEdge } from '@/lib/adminJwtVerifyEdge'
import { parseLocaleFromPathname, withLocalePath } from '@/lib/i18n/paths'
import { htmlLangForLocale, isSiteLocale } from '@/lib/i18n/config'
import { expectedCanonicalRoute, incomingPathToCanonicalRoute } from '@/lib/i18n/routeAliases'
import { frameAncestorsForPartner } from '@/lib/embed/frameAncestors'

/** Eski / kaldırılmış sayfalar — 410 Gone (arama motorları indeksten çıkarır). */
const gonePaths = new Set([
  '/services',
  '/program',
  '/home',
  '/admission',
  '/contact-2',
  '/category/uncategorized',
])

function safeDecodePath(pathname: string): string {
  try {
    return decodeURIComponent(pathname)
  } catch {
    return pathname
  }
}

/**
 * Canonical host: www vs non-www
 * 301 redirect so all traffic and PageRank go to one URL.
 *
 * Default: non-www canonical (www.example.com → example.com).
 * Set NEXT_PUBLIC_CANONICAL_PREFER_WWW=true to use www as canonical.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hostname = request.nextUrl.hostname
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1'

  if (gonePaths.has(pathname) || pathname.startsWith('/category/')) {
    return new NextResponse('Gone', { status: 410 })
  }

  const preferWww =
    process.env.NEXT_PUBLIC_CANONICAL_PREFER_WWW === 'true' ||
    process.env.NEXT_PUBLIC_CANONICAL_PREFER_WWW === '1'

  if (!isLocal) {
    const hasWww = hostname.startsWith('www.')
    if (preferWww && !hasWww) {
      const url = request.nextUrl.clone()
      url.hostname = `www.${hostname}`
      return NextResponse.redirect(url, 301)
    }
    if (!preferWww && hasWww) {
      const url = request.nextUrl.clone()
      url.hostname = hostname.slice(4)
      return NextResponse.redirect(url, 301)
    }
  }

  // Partner widget'ı (iframe): başka sitelerde açılabilen tek bölüm. Hangi
  // sitelerde açılacağı partnerin kayıtlı alan adlarına göre belirlenir.
  if (pathname === '/embed' || pathname.startsWith('/embed/')) {
    const slug = pathname.split('/')[3] ?? ''
    const res = NextResponse.next()
    res.headers.set('Content-Security-Policy', await frameAncestorsForPartner(slug))
    return res
  }

  const skipLocaleRewrite =
    pathname.startsWith('/api') ||
    pathname.startsWith('/payment') ||
    pathname.startsWith('/rezervasyon/basarisiz') ||
    pathname.startsWith('/rezervasyon/onaylandi') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/ekip') ||
    pathname.startsWith('/biletci') ||
    pathname === '/checkin' ||
    pathname.startsWith('/checkin/') ||
    pathname === '/partner' ||
    pathname.startsWith('/partner/') ||
    pathname.startsWith('/studio') ||
    // QR menü (müşteri: /q/<kod>), Poseidon Onboard (/onboard) ve bar / mutfak / servis ekranı
    // (/siparis): dil önekleri yok.
    pathname.startsWith('/q/') ||
    pathname === '/onboard' ||
    pathname.startsWith('/onboard/') ||
    pathname === '/siparis' ||
    pathname.startsWith('/siparis/') ||
    pathname === '/login' ||
    pathname.startsWith('/login/') ||
    pathname.startsWith('/_next') ||
    pathname === '/favicon.ico' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/llms.txt' ||
    pathname.startsWith('/ingest') ||
    /\.[a-zA-Z0-9]+$/.test(pathname.split('/').pop() ?? '')

  if (!skipLocaleRewrite) {
    const { locale, pathWithoutLocale } = parseLocaleFromPathname(pathname)
    if (!isSiteLocale(locale)) {
      return new NextResponse(null, { status: 404 })
    }
    // TR: canonical tour detail URLs use /tur/; 301 from legacy /tour/
    if (
      locale === 'tr' &&
      (pathWithoutLocale === '/tour' || pathWithoutLocale.startsWith('/tour/'))
    ) {
      const suffix =
        pathWithoutLocale === '/tour' ? '' : pathWithoutLocale.slice('/tour'.length)
      const newPathWithoutLocale = `/tur${suffix}`
      const url = request.nextUrl.clone()
      if (pathname.startsWith('/tr/') || pathname === '/tr') {
        url.pathname = `/tr${newPathWithoutLocale}`
      } else {
        url.pathname = newPathWithoutLocale
      }
      return NextResponse.redirect(url, 301)
    }
    // Yabancı dilde adres o dilin kanonik adresi değilse 301 (tek adres = kopya içerik yok):
    // /en/turlar → /en/tours, /en/tour/guenbatimi-turu → /en/tour/sunset-tour,
    // /de/contact → /de/kontakt. Yalnızca GET/HEAD (form gönderimleri bozulmasın).
    if (locale !== 'tr' && (request.method === 'GET' || request.method === 'HEAD')) {
      const expected = withLocalePath(locale, expectedCanonicalRoute(locale, pathWithoutLocale))
      if (expected !== safeDecodePath(pathname)) {
        const url = request.nextUrl.clone()
        url.pathname = expected
        return NextResponse.redirect(url, 301)
      }
    }
    const canonicalPath = incomingPathToCanonicalRoute(locale, pathWithoutLocale)
    const internalPath = `/${locale}${canonicalPath === '/' ? '' : canonicalPath}`
    // Sunucu bileşenlerinin (ör. [locale]/layout.tsx) geçerli yolu headers() ile
    // okuyabilmesi için — rezervasyon/yönet gibi "sade" sayfalarda Header/Footer
    // menülerini gizlemek için kullanılıyor.
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-pathname', pathname)
    if (internalPath === pathname) {
      const res = NextResponse.next({ request: { headers: requestHeaders } })
      res.headers.set('x-site-locale', locale)
      // Sayfalar önbellekten gelse de dil bilgisi her yanıtta (Bing/Yandex sinyali).
      res.headers.set('Content-Language', htmlLangForLocale(locale))
      return res
    }
    // clone + pathname: `new URL(internalPath, request.url)` strips ?query (bilet ?token= kaybolur)
    const rewriteUrl = request.nextUrl.clone()
    rewriteUrl.pathname = internalPath
    const res = NextResponse.rewrite(rewriteUrl, { request: { headers: requestHeaders } })
    res.headers.set('x-site-locale', locale)
    res.headers.set('Content-Language', htmlLangForLocale(locale))
    return res
  }

  if (pathname.startsWith('/admin')) {
    if (pathname === '/admin/login') {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }

    /** Biletçi artık `/biletci`; admin oturumu olmadan da eski URL çalışsın. */
    if (pathname === '/admin/biletci') {
      const url = request.nextUrl.clone()
      url.pathname = '/biletci'
      return NextResponse.redirect(url, 308)
    }

    const secret = process.env.ADMIN_JWT_SECRET?.trim()
    if (!secret || secret.length < 24) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'config')
      return NextResponse.redirect(url)
    }

    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value
    let ok = false
    if (token) {
      try {
        const p = await verifyAdminSessionTokenEdge(token, secret)
        ok = !!(p?.sub && p.email)
      } catch {
        ok = false
      }
    }
    if (!ok) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('from', pathname)
      return NextResponse.redirect(url)
    }
    return NextResponse.next()
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:ico|png|jpg|jpeg|gif|webp|svg|woff2?)$).*)',
  ],
}
