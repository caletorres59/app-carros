import { requireSession } from '@/lib/auth/policy'
import { listMine } from '@/lib/services/notifications'
import { NotificationsList } from '@/components/notificaciones/NotificationsList'

export default async function PortalAvisosPage() {
  const session = await requireSession()
  const items = await listMine(session.user.id)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Avisos</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Citas en el taller y novedades de tu carro.
        </p>
      </div>
      <NotificationsList initial={items} canSweep={false} />
    </div>
  )
}
