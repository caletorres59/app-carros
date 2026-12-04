import { requireSession, can } from '@/lib/auth/policy'
import { listMine } from '@/lib/services/notifications'
import { NotificationsList } from '@/components/notificaciones/NotificationsList'

export default async function NotificacionesPage() {
  const session = await requireSession()
  const items = await listMine(session.user.id)
  const canSweep = can(session, 'charges:manage')

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Avisos</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Pagos recibidos, novedades y cobros vencidos.
        </p>
      </div>
      <NotificationsList initial={items} canSweep={canSweep} />
    </div>
  )
}
