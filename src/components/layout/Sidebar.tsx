'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { cn } from '@/lib/utils'
import {
  Car, LayoutDashboard, ArrowLeftRight, HandCoins, BellRing, FileText, FileSignature,
  CalendarDays, LogOut, Menu, X, BarChart2, Wallet, Bell, Users, ClipboardList, CheckCheck, Wrench,
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

const NAV_ITEMS: {
  href: string
  label: string
  icon: typeof Car
  ownerOnly?: boolean
}[] = [
  { href: '/',              label: 'Dashboard',       icon: LayoutDashboard },
  { href: '/vehicles',      label: 'Vehículos',       icon: Car },
  { href: '/hoja-de-vida',  label: 'Hoja de vida',    icon: ClipboardList, ownerOnly: true },
  { href: '/mecanico',      label: 'Mecánico',        icon: Wrench, ownerOnly: true },
  { href: '/pagos',         label: 'Pagos',           icon: HandCoins },
  { href: '/aprobaciones',  label: 'Aprobaciones',    icon: CheckCheck },
  { href: '/transactions',  label: 'Transacciones',   icon: ArrowLeftRight },
  { href: '/desfases',      label: 'Desfases',        icon: Wallet },
  { href: '/novedades',     label: 'Novedades',       icon: Bell },
  { href: '/notificaciones', label: 'Avisos',         icon: BellRing },
  { href: '/drivers',       label: 'Conductores',     icon: Users },
  { href: '/contratos',     label: 'Contratos',       icon: FileSignature },
  { href: '/documentos',    label: 'Documentos',      icon: FileText },
  { href: '/reports',       label: 'Reportes',        icon: BarChart2 },
  { href: '/worked-days',   label: 'Días trabajados', icon: CalendarDays },
]

type Badges = Record<string, number>

interface Props {
  userName: string
  userRole: string
  badges?: Badges
}

interface NavLinksProps {
  pathname: string
  badges: Badges
  userRole: string
  onNavigate: () => void
}

function NavLinks({ pathname, badges, userRole, onNavigate }: NavLinksProps) {
  const items = NAV_ITEMS.filter((i) => !i.ownerOnly || userRole === 'OWNER')
  return (
    <nav className="flex-1 space-y-1 px-2">
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href !== '/' && pathname.startsWith(href))
        const count = badges[href] ?? 0
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{label}</span>
            {count > 0 && (
              <span
                className={cn(
                  'text-xs font-semibold rounded-full px-1.5 min-w-[1.25rem] text-center',
                  active ? 'bg-primary-foreground text-primary' : 'bg-red-100 text-red-700'
                )}
              >
                {count}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

function UserFooter({ userName, userRole }: Props) {
  return (
    <div className="border-t p-3 space-y-1">
      <div className="px-3 py-1">
        <p className="text-sm font-medium truncate">{userName}</p>
        <p className="text-xs text-muted-foreground">
          {userRole === 'OWNER' ? 'Dueño' : 'Administradora'}
        </p>
      </div>
      <button
        onClick={() => signOut({ callbackUrl: '/login' })}
        className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground w-full transition-colors"
      >
        <LogOut className="h-4 w-4" />
        Cerrar sesión
      </button>
    </div>
  )
}

export function Sidebar({ userName, userRole, badges = {} }: Props) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-56 border-r bg-background h-screen sticky top-0">
        <div className="flex items-center gap-2 px-5 py-4 border-b">
          <div className="bg-primary rounded-lg p-1.5">
            <Car className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-semibold text-sm">FlotaManager</span>
        </div>
        <div className="flex-1 py-3 overflow-y-auto">
          <NavLinks pathname={pathname} badges={badges} userRole={userRole} onNavigate={() => setMobileOpen(false)} />
        </div>
        <UserFooter userName={userName} userRole={userRole} />
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 border-b bg-background sticky top-0 z-40">
        <div className="flex items-center gap-2">
          <div className="bg-primary rounded-lg p-1.5">
            <Car className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-semibold text-sm">FlotaManager</span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}>
          <Menu className="h-5 w-5" />
        </Button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute left-0 top-0 h-full w-64 bg-background flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <div className="flex items-center gap-2">
                <div className="bg-primary rounded-lg p-1.5">
                  <Car className="h-4 w-4 text-primary-foreground" />
                </div>
                <span className="font-semibold text-sm">FlotaManager</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="flex-1 py-3">
              <NavLinks pathname={pathname} badges={badges} userRole={userRole} onNavigate={() => setMobileOpen(false)} />
            </div>
            <UserFooter userName={userName} userRole={userRole} />
          </aside>
        </div>
      )}
    </>
  )
}
