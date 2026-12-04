import { requireCan } from '@/lib/auth/policy'
import { listMine } from '@/lib/services/notifications'
import { NotificationsList } from '@/components/notificaciones/NotificationsList'

export default async function TallerAvisosPage() {
  const session = await requireCan('taller:read')
  const items = await listMine(session.user.id)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Avisos</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Novedades nuevas de la flota y citas agendadas.
        </p>
      </div>
      <NotificationsList initial={items} canSweep={false} />
    </div>
  )
}
