import { db } from '@/lib/db'
import type { TxKind, TxDirection } from '@prisma/client'
import { parseCalendarDate, isoWeekStart, toCalendarISO } from '@/domain/date'
import { AppError } from '@/domain/errors'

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
  return db.transaction.findMany({
    where,
    include: {
      vehicle: { select: { plate: true, alias: true } },
      driver: { select: { firstName: true, lastName: true } },
    },
    orderBy: { date: 'desc' },
    take: params.take ?? 100,
  })
}

interface CreateInput {
  vehicleId: string
  date: string // YYYY-MM-DD
  kind: TxKind
  amount: number
  pendingAmount?: number
  category?: string | null
  odometerKm?: number | null
  notes?: string | null
  createdById: string
}

/** Crea una transacción resolviendo conductor, asignación, cuota semanal y dirección. */
export async function createTransaction(input: CreateInput) {
  if (!input.vehicleId || !input.date || !input.kind || !input.amount) {
    throw AppError.validation('Faltan campos requeridos')
  }
  if (input.amount <= 0) throw AppError.validation('El monto debe ser mayor a cero')

  const date = parseCalendarDate(input.date)
  const direction = DIRECTION[input.kind]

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
    void toCalendarISO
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
      amount: Number(input.amount),
      pendingAmount: Number(input.pendingAmount) || 0,
      category: input.category || null,
      odometerKm: input.odometerKm ? Number(input.odometerKm) : null,
      notes: input.notes || null,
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
        odometerKm: input.odometerKm ? Number(input.odometerKm) : null,
        category: input.category || 'Otro',
        description: input.notes || input.category || 'Mantenimiento',
        cost: Number(input.amount),
        createdById: input.createdById,
      },
    })
  }

  if (weeklyChargeId) await recalcWeeklyCharge(weeklyChargeId)

  return tx
}

export async function recalcWeeklyCharge(id: string) {
  const wc = await db.weeklyCharge.findUnique({ where: { id }, include: { payments: true } })
  if (!wc) return
  const paid = wc.payments.filter((p) => p.deletedAt === null).reduce((s, p) => s + p.amount, 0)
  const status = paid <= 0 ? 'PENDING' : paid >= wc.amountDue ? 'PAID' : 'PARTIAL'
  await db.weeklyCharge.update({ where: { id }, data: { amountPaid: paid, status } })
}
