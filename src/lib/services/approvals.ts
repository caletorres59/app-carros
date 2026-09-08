import { db } from '@/lib/db'
import { storage } from '@/lib/storage'
import { isoWeekStart } from '@/domain/date'
import { writeAudit } from '@/lib/audit'
import { AppError } from '@/domain/errors'
import { addChargeAdjustment, recalcWeeklyCharge } from '@/lib/services/charges'
import { notifyAprobacionResuelta, notifyGastoAprobado } from '@/lib/notify'
import { formatCurrency } from '@/lib/utils'

// Aprobación del dueño para los descuentos a la cuota que registra la admin.
// Un gasto/mantenimiento que la admin marca "descontar de la cuota" nace
// approvalStatus='PENDING' y NO crea el ChargeAdjustment; recién al aprobar se
// aplica el descuento. Al rechazar, la transacción queda en el libro sin tocar
// la cuota.

const driverName = (d: { firstName: string; lastName: string } | null | undefined) =>
  d ? `${d.firstName} ${d.lastName}`.trim() : null

export interface ApprovalRow {
  id: string
  date: Date
  weekStart: Date
  kind: 'EXPENSE' | 'MAINTENANCE'
  amount: number
  category: string | null
  notes: string | null
  vehicle: { id: string; plate: string; alias: string }
  conductor: string | null
  solicitadoPor: string | null
  facturaUrl: string | null
  facturaEsImagen: boolean
}

/** Solicitudes pendientes de aprobación (más vieja primero). */
export async function listPendingApprovals(): Promise<ApprovalRow[]> {
  const txs = await db.transaction.findMany({
    where: { approvalStatus: 'PENDING', deletedAt: null },
    orderBy: { createdAt: 'asc' },
    include: {
      vehicle: { select: { id: true, plate: true, alias: true } },
      driver: { select: { firstName: true, lastName: true } },
      createdBy: { select: { name: true } },
      documentLinks: {
        select: { document: { select: { storageKey: true, mimeType: true } } },
      },
    },
  })

  const store = await storage()
  return Promise.all(
    txs.map(async (t) => {
      const doc = t.documentLinks[0]?.document ?? null
      return {
        id: t.id,
        date: t.date,
        weekStart: isoWeekStart(t.date),
        kind: t.kind as 'EXPENSE' | 'MAINTENANCE',
        amount: t.amount,
        category: t.category,
        notes: t.notes,
        vehicle: t.vehicle,
        conductor: driverName(t.driver),
        solicitadoPor: t.createdBy?.name ?? null,
        facturaUrl: doc ? await store.getSignedUrl(doc.storageKey, 3600).catch(() => null) : null,
        facturaEsImagen: !!doc?.mimeType?.startsWith('image/'),
      }
    }),
  )
}

export async function countPendingApprovals(): Promise<number> {
  return db.transaction.count({ where: { approvalStatus: 'PENDING', deletedAt: null } })
}

/** El dueño aprueba o rechaza una solicitud de descuento a la cuota. */
export async function decideApproval(
  txId: string,
  decision: 'approve' | 'reject',
  actorId: string,
  reason?: string,
): Promise<void> {
  const tx = await db.transaction.findUnique({
    where: { id: txId },
    include: { vehicle: { select: { plate: true } } },
  })
  if (!tx) throw AppError.notFound('La solicitud no existe')
  if (tx.approvalStatus !== 'PENDING') throw AppError.conflict('Esa solicitud ya fue resuelta')

  if (decision === 'reject') {
    await db.transaction.update({
      where: { id: txId },
      data: { approvalStatus: 'REJECTED', approvedById: actorId, approvedAt: new Date(), rejectionReason: reason ?? null },
    })
    await writeAudit({ actorId, action: 'approval.reject', entity: 'Transaction', entityId: txId, after: { reason } })
    await notifyAprobacionResuelta(
      { id: tx.id, vehicleId: tx.vehicleId, plate: tx.vehicle.plate, amount: tx.amount, category: tx.category ?? '', createdById: tx.createdById },
      'rechazada',
    )
    return
  }

  // Aprobar: crear el descuento en la cuota de la semana del gasto.
  const assignment = await db.vehicleAssignment.findFirst({
    where: { vehicleId: tx.vehicleId, isCurrent: true },
  })
  if (!assignment) throw AppError.validation('El vehículo ya no tiene asignación vigente')

  const weekStart = isoWeekStart(tx.date)
  const wc = await db.weeklyCharge.upsert({
    where: { assignmentId_weekStart: { assignmentId: assignment.id, weekStart } },
    update: {},
    create: {
      assignmentId: assignment.id,
      vehicleId: tx.vehicleId,
      driverId: assignment.driverId,
      weekStart,
      baseAmount: assignment.weeklyRate,
      amountDue: assignment.weeklyRate,
    },
  })
  await addChargeAdjustment(
    wc.id,
    {
      amount: -tx.amount,
      reason: `${tx.category ?? (tx.kind === 'MAINTENANCE' ? 'Mantenimiento' : 'Gasto')}: ${formatCurrency(tx.amount)}`,
      kind: tx.kind === 'MAINTENANCE' ? 'MANTENIMIENTO' : 'GASTO',
      transactionId: tx.id,
    },
    actorId,
  )
  await recalcWeeklyCharge(wc.id)
  await db.transaction.update({
    where: { id: txId },
    data: { approvalStatus: 'APPROVED', approvedById: actorId, approvedAt: new Date() },
  })
  await writeAudit({
    actorId,
    action: 'approval.approve',
    entity: 'Transaction',
    entityId: txId,
    after: { weeklyChargeId: wc.id, amount: -tx.amount },
  })
  await notifyAprobacionResuelta(
    { id: tx.id, vehicleId: tx.vehicleId, plate: tx.vehicle.plate, amount: tx.amount, category: tx.category ?? '', createdById: tx.createdById },
    'aprobada',
  )
  const actor = await db.user.findUnique({ where: { id: actorId }, select: { name: true } })
  await notifyGastoAprobado({
    id: tx.id,
    vehicleId: tx.vehicleId,
    plate: tx.vehicle.plate,
    amount: tx.amount,
    category: tx.category,
    kind: tx.kind as 'EXPENSE' | 'MAINTENANCE',
    aprobadoPor: actor?.name ?? null,
  })
}
