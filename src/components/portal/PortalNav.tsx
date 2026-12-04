'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Bell, Wallet, Inbox } from 'lucide-react'

const RESERVED = ['nueva', 'cuota', 'avisos']

const TABS = [
  {
    href: '/portal',
    label: 'Novedades',
    icon: Bell,
    match: (p: string) =>
      p === '/portal' ||
      p.startsWith('/portal/nueva') ||
      (/^\/portal\/[^/]+$/.test(p) && !RESERVED.includes(p.split('/')[2])),
  },
  { href: '/portal/cuota', label: 'Mi cuota', icon: Wallet, match: (p: string) => p.startsWith('/portal/cuota') },
  { href: '/portal/avisos', label: 'Avisos', icon: Inbox, match: (p: string) => p.startsWith('/portal/avisos') },
]

export function PortalNav({ unread = 0 }: { unread?: number }) {
  const pathname = usePathname()
  return (
    <nav className="flex border-b bg-background">
      {TABS.map((t) => {
        const active = t.match(pathname)
        const badge = t.href === '/portal/avisos' && unread > 0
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
            {badge && (
              <span className="text-xs font-semibold rounded-full px-1.5 min-w-[1.25rem] text-center bg-red-100 text-red-700">
                {unread}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
