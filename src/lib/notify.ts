import { db } from '@/lib/db'
import { writeAudit } from '@/lib/audit'
import { formatCurrency, formatDate } from '@/lib/utils'
import { sendExternalAviso, type ExternalAviso } from '@/lib/notify-external'

// Notificaciones a owner/admin. Siempre in-app — filas `Notification`
// (channel 'inapp') + el contador en el sidebar. Si hay un canal externo
// configurado (email/WhatsApp, ver .env.example), además se despacha por ahí;
// si no, queda solo el aviso in-app (decisión del dueño para la Fase A).

/** Crea una Notification in-app para cada OWNER / ADMIN activo y, si hay canal
 *  externo configurado, despacha el aviso por email/WhatsApp. */
async function notifyOwnerAdmin(
  type: string,
  payload: Record<string, unknown>,
  external?: Omit<ExternalAviso, 'type'>,
): Promise<void> {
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

  const aviso: ExternalAviso = external
    ? { type, ...external }
    : {
        type,
        title: typeof payload.title === 'string' ? payload.title : type,
        href: typeof payload.href === 'string' ? payload.href : undefined,
      }
  await sendExternalAviso(aviso)
}

/** Crea una Notification in-app para cada `userIds`. No despacha canal externo
 *  (eso lo maneja quien la llama si aplica). */
export async function notifyUsers(
  userIds: string[],
  type: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const ids = [...new Set(userIds.filter(Boolean))]
  if (ids.length === 0) return
  await db.notification.createMany({
    data: ids.map((recipientId) => ({
      recipientId,
      channel: 'inapp',
      type,
      payload: payload as object,
      status: 'pending',
    })),
  })
}

interface NovedadLike {
  id: string
  vehicleId: string
  category: string
  plate?: string
}

export async function notifyNovedadCreated(novedad: NovedadLike): Promise<void> {
  const href = `/novedades/${novedad.id}`
  const title = `Novedad ${novedad.plate ?? ''} · ${novedad.category}`.trim()
  await notifyOwnerAdmin('novedad.created', {
    novedadId: novedad.id,
    vehicleId: novedad.vehicleId,
    category: novedad.category,
    title,
    href,
  })
  // El mecánico también se entera de toda novedad (decisión de Cale). Su enlace
  // apunta a su propio portal.
  const mecanicos = await db.user.findMany({
    where: { role: 'MECANICO', isActive: true },
    select: { id: true },
  })
  await notifyUsers(mecanicos.map((m) => m.id), 'novedad.created', {
    novedadId: novedad.id,
    vehicleId: novedad.vehicleId,
    category: novedad.category,
    title,
    href: `/taller/novedad/${novedad.id}`,
  })
  await writeAudit({
    action: 'notify.novedad_created',
    entity: 'Novedad',
    entityId: novedad.id,
    after: { channel: 'inapp', vehicleId: novedad.vehicleId, category: novedad.category },
  })
}

interface CitaTallerLike {
  id: string
  vehicleId: string
  plate: string
  driverUserId: string | null
  appointmentAt: Date
  appointmentNote: string | null
}

/** El mecánico agendó una cita en el taller — avisar al conductor del carro y al dueño. */
export async function notifyCitaTaller(n: CitaTallerLike): Promise<void> {
  const owners = await db.user.findMany({ where: { role: 'OWNER', isActive: true }, select: { id: true } })
  const nota = n.appointmentNote ? ` · «${n.appointmentNote}»` : ''
  const title = `Cita en el taller · ${n.plate} · ${formatDate(n.appointmentAt)}${nota}`
  const payload = { novedadId: n.id, vehicleId: n.vehicleId, title }

  await notifyUsers(owners.map((o) => o.id), 'cita.taller', { ...payload, href: `/novedades/${n.id}` })
  if (n.driverUserId) {
    await notifyUsers([n.driverUserId], 'cita.taller', { ...payload, href: `/portal/${n.id}` })
  }
  await sendExternalAviso({ type: 'cita.taller', title, href: `/novedades/${n.id}` })
  await writeAudit({
    action: 'notify.cita_taller',
    entity: 'Novedad',
    entityId: n.id,
    after: { channel: 'inapp', plate: n.plate, appointmentAt: n.appointmentAt.toISOString() },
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

// ─────────────────────────── Aprobación de descuentos ───────────────────────────

interface AprobacionLike {
  id: string
  vehicleId: string
  plate: string
  amount: number
  category: string
}

/** La admin registró un descuento a la cuota — avisar al dueño que hay que aprobarlo. */
export async function notifyAprobacionPendiente(tx: AprobacionLike): Promise<void> {
  const recipients = await db.user.findMany({
    where: { role: 'OWNER', isActive: true },
    select: { id: true },
  })
  if (recipients.length === 0) return
  await db.notification.createMany({
    data: recipients.map((r) => ({
      recipientId: r.id,
      channel: 'inapp',
      type: 'aprobacion.pendiente',
      payload: {
        transactionId: tx.id,
        vehicleId: tx.vehicleId,
        title: `${tx.plate} · ${tx.category} · ${formatCurrency(tx.amount)} espera tu aprobación`,
        href: '/aprobaciones',
      },
      status: 'pending',
    })),
  })
  await sendExternalAviso({
    type: 'aprobacion.pendiente',
    title: `${tx.plate} · ${tx.category} · ${formatCurrency(tx.amount)} espera tu aprobación`,
    href: '/aprobaciones',
  })
  await writeAudit({
    action: 'notify.aprobacion_pendiente',
    entity: 'Transaction',
    entityId: tx.id,
    after: { channel: 'inapp', plate: tx.plate, amount: tx.amount },
  })
}

interface GastoAprobadoLike {
  id: string
  vehicleId: string
  plate: string
  amount: number
  category: string | null
  kind: 'EXPENSE' | 'MAINTENANCE'
  aprobadoPor?: string | null
}

/** Un gasto/mantenimiento quedó APROBADO (directo o vía /aprobaciones) — avisar a owner/admin
 *  y empujar al grupo de WhatsApp. */
export async function notifyGastoAprobado(g: GastoAprobadoLike): Promise<void> {
  const tipo = g.kind === 'MAINTENANCE' ? 'Mantenimiento' : 'Gasto'
  const quien = g.aprobadoPor ? ` · aprobado por ${g.aprobadoPor}` : ''
  await notifyOwnerAdmin('gasto.aprobado', {
    transactionId: g.id,
    vehicleId: g.vehicleId,
    title: `${g.plate} · ${g.category ?? tipo} · ${formatCurrency(g.amount)}${quien}`,
    href: '/transactions',
  })
  await writeAudit({
    action: 'notify.gasto_aprobado',
    entity: 'Transaction',
    entityId: g.id,
    after: { channel: 'inapp', plate: g.plate, amount: g.amount },
  })
}

/** El dueño resolvió la solicitud — avisar a quien la registró. */
export async function notifyAprobacionResuelta(
  tx: AprobacionLike & { createdById: string | null },
  resultado: 'aprobada' | 'rechazada',
): Promise<void> {
  if (!tx.createdById) return
  await db.notification.create({
    data: {
      recipientId: tx.createdById,
      channel: 'inapp',
      type: 'aprobacion.resuelta',
      payload: {
        transactionId: tx.id,
        vehicleId: tx.vehicleId,
        title: `Descuento ${tx.plate} · ${formatCurrency(tx.amount)}: ${resultado}`,
        href: '/pagos',
      },
      status: 'pending',
    },
  })
  await writeAudit({
    action: 'notify.aprobacion_resuelta',
    entity: 'Transaction',
    entityId: tx.id,
    after: { channel: 'inapp', resultado },
  })
}

// ─────────────────────────── Avisos idempotentes (barrido de alertas) ───────────────────────────

interface AvisoOnce {
  type: string
  /** Clave única del aviso: si ya existe una Notification de este `type` con este
   *  `dedupeKey` en el payload, no se vuelve a crear. */
  dedupeKey: string
  title: string
  href?: string
  body?: string
}

/** Crea el aviso a owner/admin una sola vez por `dedupeKey`. Devuelve cuántos
 *  destinatarios nuevos se notificaron (0 si ya existía). */
export async function notifyOwnerAdminOnce(a: AvisoOnce): Promise<number> {
  const already = await db.notification.findFirst({
    where: { type: a.type, payload: { path: ['dedupeKey'], equals: a.dedupeKey } },
    select: { id: true },
  })
  if (already) return 0

  const recipients = await db.user.findMany({
    where: { role: { in: ['OWNER', 'ADMIN'] }, isActive: true },
    select: { id: true },
  })
  if (recipients.length === 0) return 0

  await db.notification.createMany({
    data: recipients.map((r) => ({
      recipientId: r.id,
      channel: 'inapp',
      type: a.type,
      payload: { dedupeKey: a.dedupeKey, title: a.title, href: a.href ?? null },
      status: 'pending',
    })),
  })
  await sendExternalAviso({ type: a.type, title: a.title, body: a.body, href: a.href })
  await writeAudit({
    action: `notify.${a.type}`,
    entity: 'Notification',
    entityId: a.dedupeKey,
    after: { channel: 'inapp', title: a.title },
  })
  return recipients.length
}
