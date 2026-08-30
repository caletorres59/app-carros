'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatCurrency } from '@/lib/utils'
import { ArrowDownCircle, ArrowUpCircle, Bell } from 'lucide-react'
import type { FeedItem } from '@/lib/services/feed'

const ICON = {
  pago: { Icon: ArrowDownCircle, cls: 'bg-emerald-100 text-emerald-800' },
  gasto: { Icon: ArrowUpCircle, cls: 'bg-red-100 text-red-800' },
  novedad: { Icon: Bell, cls: 'bg-amber-100 text-amber-800' },
} as const

function hace(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.round(diff / 60000)
  if (min < 1) return 'ahora'
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  return `hace ${d} d`
}

export function LiveFeed({ initial }: { initial: FeedItem[] }) {
  const [items, setItems] = useState(initial)

  useEffect(() => {
    let alive = true
    async function tick() {
      if (document.hidden) return
      try {
        const r = await fetch('/api/feed', { cache: 'no-store' })
        if (r.ok && alive) setItems(await r.json())
      } catch {
        /* silencioso — reintenta en el próximo tick */
      }
    }
    const id = setInterval(tick, 20_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground py-4">Sin movimientos todavía</p>
  }

  return (
    <div className="space-y-1.5">
      {items.map((it) => {
        const { Icon, cls } = ICON[it.tipo]
        return (
          <Link
            key={`${it.tipo}-${it.id}`}
            href={it.href}
            className="flex items-center gap-3 bg-background rounded-lg px-3 py-2.5 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className={`p-1.5 rounded-md shrink-0 ${cls}`}>
              <Icon className="h-3.5 w-3.5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{it.titulo}</p>
              {it.detalle && <p className="text-xs text-muted-foreground truncate">{it.detalle}</p>}
            </div>
            <div className="text-right shrink-0">
              {it.monto !== null && (
                <p
                  className={`text-sm font-semibold ${
                    it.tipo === 'pago' ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {it.tipo === 'pago' ? '+' : '-'}
                  {formatCurrency(it.monto)}
                </p>
              )}
              <p className="text-xs text-muted-foreground">{hace(it.at)}</p>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
