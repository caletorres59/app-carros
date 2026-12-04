import { db } from '@/lib/db'
import type { ChargeStatus } from '@prisma/client'
import { parseCalendarDate, isoWeekStart, toCalendarISO, daysUntil } from '@/domain/date'
import { AppError } from '@/domain/errors'
import { writeAudit } from '@/lib/audit'
import { recalcWeeklyCharge } from '@/lib/services/charges'
import { notifyPaymentReceived } from '@/lib/notify'
import { storage } from '@/lib/storage'
import type { CreatePaymentInput } from '@/lib/validators/payments'

const driverName = (d: { firstName: string; lastName: string } | null | undefined) =>
  d ? `${d.firstName} ${d.lastName}`.trim() : null

// ─────────────────────────── Registrar pago ───────────────────────────

export async function createPayment(input: CreatePaymentInput & { createdById: string }) {
  const assignment = await db.vehicleAssignment.findFirst({
    where: { vehicleId: input.vehicleId, isCurrent: true },
    include: { driver: { select: { firstName: true, lastName: true } }, vehicle: { select: { plate: true } } },
  })
  if (!assignment) {
    throw AppError.validation('El vehículo no tiene una asignación vigente. Creá la asignación antes de registrar pagos.')
  }

  const date = parseCalendarDate(input.date)
  const weekStart = isoWeekStart(parseCalendarDate(input.weekStart))

  const wc = await db.weeklyCharge.upsert({
    where: { assignmentId_weekStart: { assignmentId: assignment.id, weekStart } },
    update: {},
    create: {
      assignmentId: assignment.id,
      vehicleId: input.vehicleId,
      driverId: assignment.driverId,
      weekStart,
      baseAmount: assignment.weeklyRate,
      adjustmentsTotal: 0,
      amountDue: assignment.weeklyRate,
    },
  })

  const tx = await db.transaction.create({
    data: {
      vehicleId: input.vehicleId,
      driverId: assignment.driverId,
      assignmentId: assignment.id,
      weeklyChargeId: wc.id,
      date,
      kind: 'PAYMENT',
      direction: 'IN',
      amount: input.amount,
      pendingAmount: 0,
      notes: input.notes ?? null,
      source: 'manual',
      createdById: input.createdById,
    },
  })

  if (input.receiptKey) {
    const doc = await db.document.create({
      data: {
        kind: 'PAYMENT_RECEIPT',
        title: `Comprobante ${assignment.vehicle.plate} · ${toCalendarISO(date)}`,
        storageKey: input.receiptKey,
        vehicleId: input.vehicleId,
        amount: input.amount,
        issueDate: date,
        uploadedById: input.createdById,
      },
    })
    await db.documentLink.create({ data: { documentId: doc.id, transactionId: tx.id } })
  }

  await recalcWeeklyCharge(wc.id)
  await writeAudit({
    actorId: input.createdById,
    action: 'payment.create',
    entity: 'Transaction',
    entityId: tx.id,
    after: { vehicleId: tx.vehicleId, amount: tx.amount, weekStart: toCalendarISO(weekStart), date: input.date },
  })
  await notifyPaymentReceived({
    id: tx.id,
    amount: tx.amount,
    date,
    plate: assignment.vehicle.plate,
    driverName: driverName(assignment.driver),
    weekStart,
  })

  return tx
}

// ─────────────────────────── Historial de pagos ───────────────────────────

interface ListParams {
  vehicleId?: string
  driverId?: string
  month?: string // "2026-04"
}

export interface PaymentRow {
  id: string
  date: Date
  plate: string
  alias: string
  conductor: string | null
  weekStart: Date | null
  amount: number
  falta: number
  receiptUrl: string | null
}

export async function listPayments(params: ListParams = {}): Promise<PaymentRow[]> {
  const where: Record<string, unknown> = { kind: 'PAYMENT', deletedAt: null }
  if (params.vehicleId) where.vehicleId = params.vehicleId
  if (params.driverId) where.driverId = params.driverId
  if (params.month) {
    const [y, m] = params.month.split('-').map(Number)
    where.date = { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) }
  }

  const txs = await db.transaction.findMany({
    where,
    orderBy: { date: 'desc' },
    take: 200,
    include: {
      vehicle: { select: { plate: true, alias: true } },
      driver: { select: { firstName: true, lastName: true } },
      weeklyCharge: { select: { weekStart: true, amountDue: true, amountPaid: true } },
      documentLinks: { include: { document: { select: { storageKey: true } } } },
    },
  })

  const store = await storage()
  return Promise.all(
    txs.map(async (t) => {
      const receiptKey = t.documentLinks[0]?.document.storageKey ?? null
      return {
        id: t.id,
        date: t.date,
        plate: t.vehicle.plate,
        alias: t.vehicle.alias,
        conductor: driverName(t.driver),
        weekStart: t.weeklyCharge?.weekStart ?? null,
        amount: t.amount,
        falta: t.weeklyCharge ? t.weeklyCharge.amountDue - t.weeklyCharge.amountPaid : 0,
        receiptUrl: receiptKey ? await store.getSignedUrl(receiptKey, 3600).catch(() => null) : null,
      }
    }),
  )
}

// ─────────────────────────── Cartera semanal ───────────────────────────

export interface CarteraRow {
  vehicleId: string
  plate: string
  alias: string
  conductor: string | null
  weeklyChargeId: string | null
  amountDue: number
  amountPaid: number
  falta: number
  status: ChargeStatus | 'SIN_CUOTA'
  paymentWeekday: number | null
  diasDeAtraso: number
}

export interface CarteraResumen {
  weekStart: Date
  porCobrar: number
  alDia: number
  enMora: number
  filas: CarteraRow[]
}

/** Estado de cobro de una semana (por defecto la semana en curso) para cada
 *  asignación vigente. "Quién no ha pagado". */
export async function getCarteraSemanal(weekStartIso?: string): Promise<CarteraResumen> {
  const weekStart = isoWeekStart(weekStartIso ? parseCalendarDate(weekStartIso) : new Date())

  const assignments = await db.vehicleAssignment.findMany({
    where: { isCurrent: true },
    include: {
      vehicle: { select: { id: true, plate: true, alias: true } },
      driver: { select: { firstName: true, lastName: true } },
      weeklyCharges: {
        where: { weekStart },
        select: { id: true, amountDue: true, amountPaid: true, status: true },
      },
    },
  })

  const filas: CarteraRow[] = assignments
    .map((a) => {
      const wc = a.weeklyCharges[0] ?? null
      const amountDue = wc?.amountDue ?? a.weeklyRate
      const amountPaid = wc?.amountPaid ?? 0
      const falta = Math.max(amountDue - amountPaid, 0)
      const overdue = falta > 0 && a.paymentWeekday ? diasDeAtrasoDesde(weekStart, a.paymentWeekday) : 0
      return {
        vehicleId: a.vehicle.id,
        plate: a.vehicle.plate,
        alias: a.vehicle.alias,
        conductor: driverName(a.driver),
        weeklyChargeId: wc?.id ?? null,
        amountDue,
        amountPaid,
        falta,
        status: (wc?.status ?? 'SIN_CUOTA') as CarteraRow['status'],
        paymentWeekday: a.paymentWeekday,
        diasDeAtraso: overdue,
      }
    })
    .sort((x, y) => y.falta - x.falta)

  return {
    weekStart,
    porCobrar: filas.reduce((s, f) => s + f.falta, 0),
    alDia: filas.filter((f) => f.falta === 0).length,
    enMora: filas.filter((f) => f.falta > 0).length,
    filas,
  }
}

/** Días de atraso: desde el `paymentWeekday` de esa semana hasta hoy (0 si aún no vence). */
function diasDeAtrasoDesde(weekStart: Date, paymentWeekday: number): number {
  const dueDate = new Date(weekStart)
  dueDate.setUTCDate(dueDate.getUTCDate() + (paymentWeekday - 1))
  const d = -daysUntil(dueDate)
  return d > 0 ? d : 0
}
