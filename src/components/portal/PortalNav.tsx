'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Bell, Wallet } from 'lucide-react'

const TABS = [
  { href: '/portal', label: 'Novedades', icon: Bell, match: (p: string) => p === '/portal' || p.startsWith('/portal/nueva') || /^\/portal\/[^/]+$/.test(p) },
  { href: '/portal/cuota', label: 'Mi cuota', icon: Wallet, match: (p: string) => p.startsWith('/portal/cuota') },
]

export function PortalNav() {
  const pathname = usePathname()
  return (
    <nav className="flex border-b bg-background">
      {TABS.map((t) => {
        const active = t.match(pathname)
        return (
          <Link
            key={t.href}
            href={t.href}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium border-b-2 -mb-px transition-colors',
              active
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </Link>
        )
      })}
    </nav>
  )
}
