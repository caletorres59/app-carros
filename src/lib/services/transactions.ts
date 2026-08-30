import { db } from '@/lib/db'
import type { TxKind, TxDirection } from '@prisma/client'
import { parseCalendarDate, isoWeekStart } from '@/domain/date'
import { writeAudit } from '@/lib/audit'
import { recalcWeeklyCharge } from '@/lib/services/charges'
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
export async function createTransaction(input: CreateTransactionInput & { createdById: string }) {
  const date = parseCalendarDate(input.date)
  const direction = DIRECTION[input.kind]
  const category = input.category ?? null
  const notes = input.notes ?? null
  const odometerKm = input.km ?? null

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

  await writeAudit({
    actorId: input.createdById,
    action: 'transaction.create',
    entity: 'Transaction',
    entityId: tx.id,
    after: { vehicleId: tx.vehicleId, kind: tx.kind, amount: tx.amount, date: input.date, category: category },
  })

  return tx
}

