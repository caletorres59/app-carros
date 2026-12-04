'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Bell, Check, HandCoins, AlertTriangle, ShieldAlert, MessageSquareWarning,
  CalendarClock, Clock, CheckCheck, Receipt, MessageSquare, Send,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { NotifItem } from '@/lib/services/notifications'

const TYPE_ICON: Record<string, LucideIcon> = {
  'payment.received': HandCoins,
  'payment.overdue': AlertTriangle,
  'doc.expiring': ShieldAlert,
  'novedad.created': MessageSquareWarning,
  'novedad.updated': MessageSquare,
  'cita.taller': CalendarClock,
  'aprobacion.pendiente': Clock,
  'aprobacion.resuelta': CheckCheck,
  'gasto.aprobado': Receipt,
}
const TYPE_TONE: Record<string, string> = {
  'payment.received': 'text-emerald-600',
  'payment.overdue': 'text-amber-600',
  'doc.expiring': 'text-red-600',
  'novedad.created': 'text-blue-600',
  'novedad.updated': 'text-slate-500',
  'cita.taller': 'text-blue-600',
  'aprobacion.pendiente': 'text-amber-600',
  'aprobacion.resuelta': 'text-emerald-600',
  'gasto.aprobado': 'text-emerald-600',
}

export function NotificationsList({ initial, canSweep = false }: { initial: NotifItem[]; canSweep?: boolean }) {
  const router = useRouter()
  const [items, setItems] = useState(initial)
  const [sweeping, setSweeping] = useState(false)
  const [sweepMsg, setSweepMsg] = useState('')
  const [testing, setTesting] = useState(false)
  const hasUnread = items.some((n) => !n.read)

  async function sweep() {
    setSweeping(true)
    setSweepMsg('')
    try {
      const res = await fetch('/api/alerts/sweep', { method: 'POST' })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'Error')
      setSweepMsg(
        body.total > 0
          ? `${body.total} aviso${body.total === 1 ? '' : 's'} nuevo${body.total === 1 ? '' : 's'}.`
          : 'Sin novedades: todo al día.',
      )
      router.refresh()
    } catch (e) {
      setSweepMsg(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setSweeping(false)
    }
  }

  async function testWhatsApp() {
    setTesting(true)
    setSweepMsg('')
    try {
      const res = await fetch('/api/notificaciones/test', { method: 'POST' })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'Error')
      setSweepMsg(
        body.sent
          ? 'Mensaje de prueba enviado al grupo de WhatsApp.'
          : 'WhatsApp no está configurado (faltan variables de entorno).',
      )
    } catch (e) {
      setSweepMsg(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setTesting(false)
    }
  }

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

  const toolbar = (canSweep || hasUnread) && (
    <div className="flex items-center justify-between gap-2">
      <div className="text-xs text-muted-foreground">{sweepMsg}</div>
      <div className="flex gap-2">
        {canSweep && (
          <Button size="sm" variant="outline" className="gap-1.5" disabled={sweeping} onClick={sweep}>
            <ShieldAlert className="h-3.5 w-3.5" /> {sweeping ? 'Revisando…' : 'Revisar vencimientos'}
          </Button>
        )}
        {canSweep && (
          <Button size="sm" variant="outline" className="gap-1.5" disabled={testing} onClick={testWhatsApp}>
            <Send className="h-3.5 w-3.5" /> {testing ? 'Enviando…' : 'Probar WhatsApp'}
          </Button>
        )}
        {hasUnread && (
          <Button size="sm" variant="outline" className="gap-1.5" onClick={markAll}>
            <Check className="h-3.5 w-3.5" /> Marcar todo leído
          </Button>
        )}
      </div>
    </div>
  )

  if (items.length === 0) {
    return (
      <div className="space-y-4">
        {toolbar}
        <div className="text-center py-16 text-muted-foreground">
          <Bell className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p className="font-medium">Sin avisos</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {toolbar}
      <div className="space-y-1.5">
        {items.map((n) => {
          const Icon = TYPE_ICON[n.type] ?? Bell
          return (
            <button
              key={n.id}
              onClick={() => open(n)}
              className={`w-full text-left flex items-start gap-3 rounded-lg px-3 py-2.5 shadow-sm transition-colors ${
                n.read ? 'bg-background' : 'bg-blue-50'
              }`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${TYPE_TONE[n.type] ?? 'text-muted-foreground'}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{n.title}</p>
                <p className="text-xs text-muted-foreground">{formatDate(n.createdAt)}</p>
              </div>
              {!n.read && <span className="mt-1.5 h-2 w-2 rounded-full bg-blue-500 shrink-0" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
