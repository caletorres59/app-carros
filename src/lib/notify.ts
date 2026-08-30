import { db } from '@/lib/db'
import { writeAudit } from '@/lib/audit'
import { formatCurrency, formatDate } from '@/lib/utils'

// Notificaciones. SIN email (decisión del dueño): el aviso a owner/admin es
// in-app — filas `Notification` (channel 'inapp') + el contador en el sidebar.
// El enganche de email/WhatsApp queda como TODO (ver env.RESEND_API_KEY).

/** Crea una Notification in-app para cada OWNER / ADMIN activo. */
async function notifyOwnerAdmin(type: string, payload: Record<string, unknown>): Promise<void> {
  const recipients = await db.user.findMany({
    where: { role: { in: ['OWNER', 'ADMIN'] }, isActive: true },
    select: { id: true },
  })
  if (recipients.length === 0) return
  await db.notification.createMany({
    data: recipients.map((r) => ({
      recipientId: r.id,
      channel: 'inapp',
      type,
      payload: payload as object,
      status: 'pending',
    })),
  })
  // TODO(email/WhatsApp): si env.RESEND_API_KEY / WHATSAPP_API_URL, despachar aquí.
}

interface NovedadLike {
  id: string
  vehicleId: string
  category: string
}

export async function notifyNovedadCreated(novedad: NovedadLike): Promise<void> {
  await notifyOwnerAdmin('novedad.created', {
    novedadId: novedad.id,
    vehicleId: novedad.vehicleId,
    category: novedad.category,
    href: `/novedades/${novedad.id}`,
  })
  await writeAudit({
    action: 'notify.novedad_created',
    entity: 'Novedad',
    entityId: novedad.id,
    after: { channel: 'inapp', vehicleId: novedad.vehicleId, category: novedad.category },
  })
}

interface PaymentLike {
  id: string
  amount: number
  date: Date
  plate: string
  driverName: string | null
  weekStart: Date | null
}

export async function notifyPaymentReceived(p: PaymentLike): Promise<void> {
  const semana = p.weekStart ? ` · semana del ${formatDate(p.weekStart)}` : ''
  await notifyOwnerAdmin('payment.received', {
    transactionId: p.id,
    title: `Pago ${p.plate}${p.driverName ? ` · ${p.driverName}` : ''} · ${formatCurrency(p.amount)}${semana}`,
    href: '/pagos/historial',
  })
  await writeAudit({
    action: 'notify.payment_received',
    entity: 'Transaction',
    entityId: p.id,
    after: { channel: 'inapp', amount: p.amount, plate: p.plate },
  })
}

interface OverdueLike {
  weeklyChargeId: string
  plate: string
  driverName: string | null
  falta: number
  diasDeAtraso: number
}

export async function notifyPaymentOverdue(o: OverdueLike): Promise<void> {
  await notifyOwnerAdmin('payment.overdue', {
    weeklyChargeId: o.weeklyChargeId,
    title: `${o.plate}${o.driverName ? ` · ${o.driverName}` : ''} debe ${formatCurrency(o.falta)} (${o.diasDeAtraso} días de atraso)`,
    href: '/pagos',
  })
}
