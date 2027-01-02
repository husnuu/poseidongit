'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  BarChart3,
  CalendarCheck,
  Sailboat,
  Route,
  ConciergeBell,
  LayoutTemplate,
  Star,
  MessageSquareHeart,
  ChefHat,
  QrCode,
  ReceiptText,
  ShoppingBag,
  SlidersHorizontal,
  TrendingUp,
  ClipboardList,
  MessageSquare,
  MessageCircle,
  Bot,
  Handshake,
  Code2,
  Newspaper,
  PenSquare,
  ScanLine,
  Ticket,
  UsersRound,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  type LucideIcon,
} from 'lucide-react'
import { useAdminAuth } from '@/components/admin/AdminAuthContext'
import { SiteLogo } from '@/components/staff/staffUi'

const AGENT_TOKEN_KEY = 'poseidon_agent_token'
const AGENT_EMAIL_KEY = 'poseidon_agent_email'
const COLLAPSED_STORAGE_KEY = 'poseidon_admin_sidebar_collapsed'

type NavItem = { href: string; label: string; icon: LucideIcon; external?: boolean; /** Alt sayfalarda işaretlenmesin. */ exact?: boolean }

/** Yalnızca gerçekten var olan rotalar. Biletçi, Check-in ve Studio ayrı girişli panellerdir (yeni sekmede açılır). */
const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Operasyon',
    items: [
      { href: '/admin/bookings', label: 'Rezervasyonlar', icon: CalendarCheck },
      { href: '/admin/gun-sonu', label: 'Gün sonu', icon: BarChart3 },
      { href: '/admin/faturalar', label: 'Faturalar', icon: ReceiptText },
      { href: '/admin/cikti-listesi', label: 'Çıktı listesi', icon: ClipboardList },
      { href: '/admin/yorumlar', label: 'Misafir yorumları', icon: MessageSquareHeart },
      { href: '/biletci', label: 'Biletçi paneli', icon: Ticket, external: true },
      { href: '/checkin', label: 'Check-in paneli', icon: ScanLine, external: true },
    ],
  },
  {
    title: 'QR menü',
    items: [
      { href: '/admin/qr-menu', label: 'Siparişler', icon: ShoppingBag, exact: true },
      { href: '/admin/qr-menu/konumlar', label: 'Konumlar ve QR kodlar', icon: QrCode },
      { href: '/admin/qr-menu/ayarlar', label: 'Stok ve ayarlar', icon: SlidersHorizontal },
      { href: '/admin/qr-menu/raporlar', label: 'Satış raporları', icon: TrendingUp },
      { href: '/siparis', label: 'Bar / mutfak ekranı', icon: ChefHat, external: true },
    ],
  },
  {
    title: 'Poseidon Onboard',
    items: [
      { href: '/admin/onboard', label: 'Genel bakış', icon: Sailboat, exact: true },
      { href: '/admin/onboard/program', label: 'Tur programı ve duyurular', icon: Route },
      { href: '/admin/onboard/concierge', label: 'Ekip çağrıları', icon: ConciergeBell },
      { href: '/admin/onboard/icerik', label: 'Portal içeriği', icon: LayoutTemplate },
      { href: '/admin/onboard/degerlendirmeler', label: 'Değerlendirmeler', icon: Star },
    ],
  },
  {
    title: 'Yönetim',
    items: [
      { href: '/admin/personel', label: 'Personel', icon: UsersRound },
      { href: '/admin/partners', label: 'Partnerler', icon: Handshake },
      { href: '/admin/widget', label: 'Web sitesi widget', icon: Code2 },
      { href: '/admin/blog', label: 'Blog yazıları', icon: Newspaper },
      { href: '/studio', label: 'Site içeriği (Studio)', icon: PenSquare, external: true },
    ],
  },
  {
    title: 'İletişim',
    items: [
      { href: '/admin/yacht-inquiries', label: 'Motoryat mesajları', icon: MessageSquare },
      { href: '/admin/whatsapp', label: 'WhatsApp', icon: MessageCircle },
      { href: '/admin/chatbot', label: 'Sohbet asistanı', icon: Bot },
    ],
  },
]

export default function AdminSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, signOutAll } = useAdminAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSED_STORAGE_KEY) === '1')
    } catch {
      /* localStorage kapalı olabilir — varsayılan açık kalır */
    }
  }, [])

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(COLLAPSED_STORAGE_KEY, next ? '1' : '0')
      } catch {
        /* no-op */
      }
      return next
    })
  }

  const handleLogout = async () => {
    await signOutAll()
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(AGENT_TOKEN_KEY)
      window.sessionStorage.removeItem(AGENT_EMAIL_KEY)
    }
    router.replace('/login')
  }

  const renderNav = (isCollapsed: boolean) => (
    <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          {!isCollapsed && (
            <p className="mb-1 px-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#8a919a]">{group.title}</p>
          )}
          <div className="flex flex-col gap-0.5">
            {group.items.map(({ href, label, icon: Icon, external, exact }) => {
              const active = !external && (pathname === href || (!exact && pathname?.startsWith(`${href}/`)))
              return (
                <Link
                  key={href}
                  href={href}
                  title={isCollapsed ? label : undefined}
                  {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
                  className={`group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[14px] font-medium transition-colors ${
                    active ? 'bg-[#edf3fa] text-primary' : 'text-[#3b4149] hover:bg-[#f3f4f6] hover:text-[#16191d]'
                  } ${isCollapsed ? 'justify-center' : ''}`}
                >
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? '' : 'text-[#7a828c] group-hover:text-[#3b4149]'}`} aria-hidden />
                  {!isCollapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
                  {!isCollapsed && external && <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#a3a9b0]" aria-hidden />}
                </Link>
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )

  const renderProfile = (isCollapsed: boolean) => (
    <div className="shrink-0 border-t border-[#e9ebee] p-3">
      <div className={`flex items-center gap-2.5 rounded-lg px-2 py-2 ${isCollapsed ? 'justify-center' : ''}`}>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#eef0f3] text-[13px] font-semibold text-[#3b4149]">
          {(user?.email ?? '?').slice(0, 1).toUpperCase()}
        </div>
        {!isCollapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-[#16191d]">{user?.email ?? '—'}</p>
            <p className="truncate text-xs text-[#8a919a]">Yönetici</p>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={handleLogout}
        title={isCollapsed ? 'Çıkış' : undefined}
        className={`mt-1 flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[14px] font-medium text-[#646b75] transition-colors hover:bg-[#f3f4f6] hover:text-[#16191d] ${
          isCollapsed ? 'justify-center' : ''
        }`}
      >
        <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden />
        {!isCollapsed && <span>Çıkış</span>}
      </button>
    </div>
  )

  return (
    <>
      {/* Mobil üst çubuk (anasayfa header'ı gibi: beyaz, logo solda) */}
      <div className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between border-b border-[#e9ebee] bg-white/95 px-4 backdrop-blur md:hidden print:hidden">
        <Link href="/admin/bookings" className="flex items-center gap-2.5">
          <SiteLogo className="h-7" />
          <span className="h-5 w-px bg-[#e3e6ea]" aria-hidden />
          <span className="text-sm font-medium text-[#646b75]">Yönetim</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Menüyü aç"
          className="flex h-9 w-9 items-center justify-center rounded-md text-[#3b4149] hover:bg-[#f3f4f6]"
        >
          <Menu className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {/* Masaüstü: kalıcı, daraltılabilir sol menü */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#e9ebee] bg-[#fbfbfc] transition-[width] duration-150 md:flex print:hidden ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        <Link
          href="/admin/bookings"
          className={`flex h-16 shrink-0 items-center gap-3 border-b border-[#e9ebee] ${collapsed ? 'justify-center px-2' : 'px-5'}`}
        >
          {collapsed ? (
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-semibold text-white">P</span>
          ) : (
            <div className="flex min-w-0 items-center gap-3">
              <SiteLogo className="h-7" />
              <span className="h-5 w-px bg-[#e3e6ea]" aria-hidden />
              <span className="text-sm font-medium text-[#646b75]">Yönetim</span>
            </div>
          )}
        </Link>
        {renderNav(collapsed)}
        {renderProfile(collapsed)}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Menüyü genişlet' : 'Menüyü daralt'}
          className="flex h-10 shrink-0 items-center justify-center gap-2 border-t border-[#e9ebee] text-[13px] font-medium text-[#8a919a] hover:bg-[#f3f4f6] hover:text-[#16191d]"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" aria-hidden /> : <PanelLeftClose className="h-4 w-4" aria-hidden />}
          {!collapsed && <span>Daralt</span>}
        </button>
      </aside>

      {/* Mobil: açılır menü */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-[#0d1117]/50" aria-hidden onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-72 max-w-[82vw] flex-col bg-white shadow-xl">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#e9ebee] px-4">
              <SiteLogo className="h-7" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Menüyü kapat"
                className="flex h-9 w-9 items-center justify-center rounded-md text-[#646b75] hover:bg-[#f3f4f6]"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            {renderNav(false)}
            {renderProfile(false)}
          </aside>
        </div>
      )}
    </>
  )
}
