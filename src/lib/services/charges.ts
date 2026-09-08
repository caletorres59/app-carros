import { db } from '@/lib/db'
import type { ChargeStatus, PrismaClient } from '@prisma/client'
import { isoWeekStart, toCalendarISO } from '@/domain/date'
import { writeAudit } from '@/lib/audit'
import { AppError } from '@/domain/errors'
import type { ChargeAdjustmentInput } from '@/lib/validators/charges'

// Motor de cargos semanales. La cuota vive en la ASIGNACIÓN (VehicleAssignment);
// cada semana ISO de una asignación vigente genera una WeeklyCharge.
//   amountDue = baseAmount + adjustmentsTotal
//   status    = PENDING | PARTIAL | PAID  (WAIVED solo se pone/quita a mano)

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const MAX_WEEKS = 260 // cap defensivo (≈ 5 años)

function statusFor(paid: number, amountDue: number, current: ChargeStatus): ChargeStatus {
  if (current === 'WAIVED') return 'WAIVED'
  if (paid <= 0) return 'PENDING'
  return paid >= amountDue ? 'PAID' : 'PARTIAL'
}

/** Recalcula adjustmentsTotal, amountDue, amountPaid y status de una cuota. */
export async function recalcWeeklyCharge(id: string): Promise<void> {
  const wc = await db.weeklyCharge.findUnique({
    where: { id },
    include: {
      payments: { where: { deletedAt: null }, select: { amount: true } },
      adjustments: { select: { amount: true } },
    },
  })
  if (!wc) return
  const adjustmentsTotal = wc.adjustments.reduce((s, a) => s + a.amount, 0)
  const amountDue = wc.baseAmount + adjustmentsTotal
  const amountPaid = wc.payments.reduce((s, p) => s + p.amount, 0)
  await db.weeklyCharge.update({
    where: { id },
    data: { adjustmentsTotal, amountDue, amountPaid, status: statusFor(amountPaid, amountDue, wc.status) },
  })
}

interface GenerateOpts {
  vehicleId?: string
  upTo?: Date
  /** Cuántas semanas hacia atrás generar además de la actual. Default 0 = solo la
   *  semana en curso. NO backfillear todo el histórico: la cartera cuenta solo lo
   *  que hay registrado (decisión de Cale). */
  weeksBack?: number
  /** Genera desde la semana del último pago de cada asignación (fallback:
   *  startDate). Así la deuda se acumula sola semana a semana desde que el
   *  conductor dejó de pagar. Úsalo en el cron y en el semáforo de cuota. */
  fromLastPayment?: boolean
  dryRun?: boolean
}

/** Crea las WeeklyCharge que falten para cada asignación vigente — por defecto
 *  solo la semana en curso (`weeksBack` para incluir semanas recientes). No toca
 *  las que ya existen. `client` permite correrlo desde un script con DIRECT_URL. */
export async function generateWeeklyCharges(
  opts: GenerateOpts = {},
  client: PrismaClient = db,
): Promise<{ created: number; existing: number; assignments: number }> {
  const assignments = await client.vehicleAssignment.findMany({
    where: { isCurrent: true, ...(opts.vehicleId ? { vehicleId: opts.vehicleId } : {}) },
    select: { id: true, vehicleId: true, driverId: true, weeklyRate: true, startDate: true },
  })

  const lastMonday = isoWeekStart(opts.upTo ?? new Date()).getTime()
  const windowStart = lastMonday - Math.max(0, opts.weeksBack ?? 0) * WEEK_MS
  let created = 0
  let existing = 0

  for (const a of assignments) {
    let anchor = windowStart
    if (opts.fromLastPayment) {
      const lastPay = await client.transaction.findFirst({
        where: { assignmentId: a.id, kind: 'PAYMENT', deletedAt: null },
        orderBy: { date: 'desc' },
        select: { date: true },
      })
      anchor = isoWeekStart(lastPay?.date ?? a.startDate).getTime()
    }
    const firstMonday = Math.max(isoWeekStart(a.startDate).getTime(), anchor)
    const weekStarts: Date[] = []
    for (let t = firstMonday, i = 0; t <= lastMonday && i < MAX_WEEKS; t += WEEK_MS, i++) {
      weekStarts.push(new Date(t))
    }

    const present = new Set(
      (
        await client.weeklyCharge.findMany({
          where: { assignmentId: a.id },
          select: { weekStart: true },
        })
      ).map((w) => toCalendarISO(w.weekStart)),
    )
    const missing = weekStarts.filter((d) => !present.has(toCalendarISO(d)))
    existing += weekStarts.length - missing.length
    created += missing.length

    if (opts.dryRun || missing.length === 0) continue
    await client.weeklyCharge.createMany({
      data: missing.map((weekStart) => ({
        assignmentId: a.id,
        vehicleId: a.vehicleId,
        driverId: a.driverId,
        weekStart,
        baseAmount: a.weeklyRate,
        adjustmentsTotal: 0,
        amountDue: a.weeklyRate,
        amountPaid: 0,
        status: 'PENDING' as ChargeStatus,
      })),
      skipDuplicates: true,
    })
  }

  return { created, existing, assignments: assignments.length }
}

/** Registra un ajuste a una cuota semanal (descuento por día no trabajado,
 *  festivo, taller…) y recalcula el estado. `amount` va con signo. */
export async function addChargeAdjustment(
  weeklyChargeId: string,
  input: ChargeAdjustmentInput,
  actorId: string,
): Promise<void> {
  const wc = await db.weeklyCharge.findUnique({ where: { id: weeklyChargeId }, select: { id: true } })
  if (!wc) throw AppError.notFound('La cuota semanal no existe')

  await db.chargeAdjustment.create({
    data: {
      weeklyChargeId,
      amount: input.amount,
      reason: input.reason,
      kind: input.kind ?? 'MANUAL',
      transactionId: input.transactionId ?? null,
      createdById: actorId,
    },
  })
  await recalcWeeklyCharge(weeklyChargeId)

  await writeAudit({
    actorId,
    action: 'charge.adjust',
    entity: 'WeeklyCharge',
    entityId: weeklyChargeId,
    after: { amount: input.amount, reason: input.reason },
  })
}

/** Cuota de una asignación para una semana (para el form de pago: saber cuánto falta). */
export async function getCharge(assignmentId: string, weekStart: Date) {
  return db.weeklyCharge.findUnique({
    where: { assignmentId_weekStart: { assignmentId, weekStart } },
    select: { id: true, weekStart: true, baseAmount: true, amountDue: true, amountPaid: true, status: true },
  })
}

export { toCalendarISO }
