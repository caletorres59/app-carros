'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Bell, Check } from 'lucide-react'
import type { NotifItem } from '@/lib/services/notifications'

export function NotificationsList({ initial }: { initial: NotifItem[] }) {
  const router = useRouter()
  const [items, setItems] = useState(initial)
  const hasUnread = items.some((n) => !n.read)

  async function open(n: NotifItem) {
    if (!n.read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)))
      await fetch(`/api/notificaciones/${n.id}`, { method: 'PATCH' }).catch(() => {})
      router.refresh()
    }
    if (n.href) router.push(n.href)
  }

  async function markAll() {
    setItems((prev) => prev.map((x) => ({ ...x, read: true })))
    await fetch('/api/notificaciones', { method: 'PATCH' }).catch(() => {})
    router.refresh()
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <Bell className="h-10 w-10 mx-auto mb-3 opacity-20" />
        <p className="font-medium">Sin avisos</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {hasUnread && (
        <div className="flex justify-end">
          <Button size="sm" variant="outline" className="gap-1.5" onClick={markAll}>
            <Check className="h-3.5 w-3.5" /> Marcar todo leído
          </Button>
        </div>
      )}
      <div className="space-y-1.5">
        {items.map((n) => (
          <button
            key={n.id}
            onClick={() => open(n)}
            className={`w-full text-left flex items-start gap-3 rounded-lg px-3 py-2.5 shadow-sm transition-colors ${
              n.read ? 'bg-background' : 'bg-blue-50'
            }`}
          >
            {!n.read && <span className="mt-1.5 h-2 w-2 rounded-full bg-blue-500 shrink-0" />}
            <div className={`flex-1 min-w-0 ${n.read ? 'ml-5' : ''}`}>
              <p className="text-sm font-medium">{n.title}</p>
              <p className="text-xs text-muted-foreground">{formatDate(n.createdAt)}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
