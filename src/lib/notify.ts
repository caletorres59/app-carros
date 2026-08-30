import { writeAudit } from '@/lib/audit'

// Notificaciones. Por ahora SIN email (decisión del dueño): el aviso a owner/admin
// es el contador de novedades abiertas en la app. Esta función deja el punto de
// enganche para conectar email (Resend) más adelante — ver env.RESEND_API_KEY.

interface NovedadLike {
  id: string
  vehicleId: string
  category: string
}

export async function notifyNovedadCreated(novedad: NovedadLike): Promise<void> {
  await writeAudit({
    action: 'notify.novedad_created',
    entity: 'Novedad',
    entityId: novedad.id,
    after: { channel: 'inapp', vehicleId: novedad.vehicleId, category: novedad.category },
  })
  // TODO(email): si env.RESEND_API_KEY, enviar correo a OWNER + ADMIN.
}
