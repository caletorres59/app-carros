import { db } from '@/lib/db'
import type { TxKind, TxDirection, Role } from '@prisma/client'
import { parseCalendarDate, isoWeekStart } from '@/domain/date'
import { writeAudit } from '@/lib/audit'
import { recalcWeeklyCharge, addChargeAdjustment } from '@/lib/services/charges'
import { formatCurrency } from '@/lib/utils'
import { notifyAprobacionPendiente, notifyGastoAprobado } from '@/lib/notify'
import type { CreateTransactionInput } from '@/lib/validators/transactions'

export { recalcWeeklyCharge }

const DIRECTION: Record<TxKind, TxDirection> = {
  PAYMENT: 'IN',
  EXPENSE: 'OUT',
  MAINTENANCE: 'OUT',
  ADJUSTMENT: 'IN',
}

interface ListParams {
  vehicleId?: string
  kind?: TxKind
  month?: string // "2026-04"
  sinFactura?: boolean // solo gastos manuales sin documento ligado
  take?: number
}

export async function listTransactions(params: ListParams = {}) {
  const where: Record<string, unknown> = { deletedAt: null }
  if (params.vehicleId) where.vehicleId = params.vehicleId
  if (params.kind) where.kind = params.kind
  if (params.month) {
    const [y, m] = params.month.split('-').map(Number)
    where.date = {
      gte: new Date(Date.UTC(y, m - 1, 1)),
      lt: new Date(Date.UTC(y, m, 1)),
    }
  }
  if (params.sinFactura) {
    where.kind = { in: ['EXPENSE', 'MAINTENANCE'] }
    where.source = 'manual'
    where.documentLinks = { none: {} }
  }
  return db.transaction.findMany({
    where,
    include: {
      vehicle: { select: { plate: true, alias: true } },
      driver: { select: { firstName: true, lastName: true } },
      documentLinks: { select: { document: { select: { id: true, kind: true } } } },
    },
    orderBy: { date: 'desc' },
    take: params.take ?? 100,
  })
}

/** Crea una transacción resolviendo conductor, asignación, cuota semanal y dirección.
 *  El input ya viene validado por `createTransactionSchema`. */
export async function createTransaction(
  input: CreateTransactionInput & { createdById: string; createdByRole: Role },
) {
  const date = parseCalendarDate(input.date)
  const direction = DIRECTION[input.kind]
  const category = input.category ?? null
  const notes = input.notes ?? null
  const odometerKm = input.km ?? null

  // Un descuento a la cuota que pide la ADMIN necesita el visto bueno del dueño.
  const descuentaCuota = !!input.deductFromCuota && (input.kind === 'EXPENSE' || input.kind === 'MAINTENANCE')
  const necesitaAprobacion = descuentaCuota && input.createdByRole === 'ADMIN'

  const assignment =
    input.kind === 'PAYMENT'
      ? await db.vehicleAssignment.findFirst({
          where: { vehicleId: input.vehicleId, isCurrent: true },
        })
      : null

  let weeklyChargeId: string | null = null
  if (input.kind === 'PAYMENT' && assignment) {
    const weekStart = isoWeekStart(date)
    const wc = await db.weeklyCharge.upsert({
      where: { assignmentId_weekStart: { assignmentId: assignment.id, weekStart } },
      update: {},
      create: {
        assignmentId: assignment.id,
        vehicleId: input.vehicleId,
        driverId: assignment.driverId,
        weekStart,
        baseAmount: assignment.weeklyRate,
        amountDue: assignment.weeklyRate,
      },
    })
    weeklyChargeId = wc.id
  }

  const tx = await db.transaction.create({
    data: {
      vehicleId: input.vehicleId,
      driverId: assignment?.driverId ?? null,
      assignmentId: assignment?.id ?? null,
      weeklyChargeId,
      date,
      kind: input.kind,
      direction,
      amount: input.amount,
      pendingAmount: input.pendingAmount ?? 0,
      category,
      odometerKm,
      notes,
      source: 'manual',
      approvalStatus: necesitaAprobacion ? 'PENDING' : 'APPROVED',
      createdById: input.createdById,
    },
    include: { vehicle: { select: { plate: true, alias: true } } },
  })

  if (input.kind === 'MAINTENANCE') {
    await db.maintenance.create({
      data: {
        vehicleId: input.vehicleId,
        transactionId: tx.id,
        date,
        odometerKm,
        category: category ?? 'Otro',
        description: notes ?? category ?? 'Mantenimiento',
        cost: input.amount,
        vendorName: input.vendorName ?? null,
        nextServiceKm: input.nextServiceKm ?? null,
        nextServiceDate: input.nextServiceDate ? parseCalendarDate(input.nextServiceDate) : null,
        createdById: input.createdById,
      },
    })
  }

  if (input.invoiceKey && input.kind !== 'PAYMENT') {
    const doc = await db.document.create({
      data: {
        kind: 'VENDOR_INVOICE',
        title: `Factura ${tx.vehicle.plate} · ${input.date}${category ? ` · ${category}` : ''}`,
        storageKey: input.invoiceKey,
        vehicleId: input.vehicleId,
        vendorName: input.vendorName ?? null,
        amount: input.amount,
        issueDate: date,
        uploadedById: input.createdById,
      },
    })
    await db.documentLink.create({ data: { documentId: doc.id, transactionId: tx.id } })
  }

  if (weeklyChargeId) await recalcWeeklyCharge(weeklyChargeId)

  if (descuentaCuota) {
    const gastoAssignment = await db.vehicleAssignment.findFirst({
      where: { vehicleId: input.vehicleId, isCurrent: true },
    })
    if (!gastoAssignment) throw new Error('El vehículo no tiene asignación vigente — no se puede descontar de la cuota')

    if (necesitaAprobacion) {
      // Queda a la espera del dueño: el ChargeAdjustment se crea al aprobar.
      await notifyAprobacionPendiente({
        id: tx.id,
        vehicleId: tx.vehicleId,
        plate: tx.vehicle.plate,
        amount: tx.amount,
        category: category ?? (input.kind === 'MAINTENANCE' ? 'Mantenimiento' : 'Gasto'),
      })
    } else {
      const weekStart = isoWeekStart(date)
      const wc = await db.weeklyCharge.upsert({
        where: { assignmentId_weekStart: { assignmentId: gastoAssignment.id, weekStart } },
        update: {},
        create: {
          assignmentId: gastoAssignment.id,
          vehicleId: input.vehicleId,
          driverId: gastoAssignment.driverId,
          weekStart,
          baseAmount: gastoAssignment.weeklyRate,
          amountDue: gastoAssignment.weeklyRate,
        },
      })
      await addChargeAdjustment(
        wc.id,
        {
          amount: -input.amount,
          reason: `${category ?? (input.kind === 'MAINTENANCE' ? 'Mantenimiento' : 'Gasto')}: ${formatCurrency(input.amount)}`,
          kind: input.kind === 'MAINTENANCE' ? 'MANTENIMIENTO' : 'GASTO',
          transactionId: tx.id,
        },
        input.createdById,
      )
    }
  }

  await writeAudit({
    actorId: input.createdById,
    action: 'transaction.create',
    entity: 'Transaction',
    entityId: tx.id,
    after: { vehicleId: tx.vehicleId, kind: tx.kind, amount: tx.amount, date: input.date, category: category },
  })

  // Cualquier gasto/mantenimiento que entra directo (sin quedar PENDING) ya está aprobado.
  if ((input.kind === 'EXPENSE' || input.kind === 'MAINTENANCE') && tx.approvalStatus === 'APPROVED') {
    await notifyGastoAprobado({
      id: tx.id,
      vehicleId: tx.vehicleId,
      plate: tx.vehicle.plate,
      amount: tx.amount,
      category,
      kind: input.kind,
    })
  }

  return tx
}

