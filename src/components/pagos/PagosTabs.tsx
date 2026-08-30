import Link from 'next/link'
import { cn } from '@/lib/utils'

const TABS = [
  { href: '/pagos', label: 'Cartera' },
  { href: '/pagos/historial', label: 'Historial' },
]

export function PagosTabs({ active }: { active: string }) {
  return (
    <div className="flex gap-1 border-b">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cn(
            'px-3 py-2 text-sm font-medium -mb-px border-b-2 transition-colors',
            active === t.href
              ? 'border-foreground text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {t.label}
        </Link>
      ))}
    </div>
  )
}
