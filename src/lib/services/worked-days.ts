import { db } from '@/lib/db'
import type { WorkedStatus } from '@prisma/client'
import { calendarDate, parseCalendarDate, isoWeekStart, toCalendarISO } from '@/domain/date'
import { writeAudit } from '@/lib/audit'
import { AppError } from '@/domain/errors'
import { addChargeAdjustment } from '@/lib/services/charges'
import type { SetWorkedDayInput, DeleteWorkedDayInput } from '@/lib/validators/worked-days'

const NO_WORK: WorkedStatus[] = ['NOT_WORKED', 'WORKSHOP']
const AJUSTE_TAG = 'días no trabajados'

// ─────────────────────────── Matriz mensual ───────────────────────────

export interface MatrixCell {
  status: WorkedStatus | null
  notes: string | null
}
export interface MatrixRow {
  vehicleId: string
  plate: string
  alias: string
  conductor: string | null
  days: MatrixCell[] // index 0 = día 1
}

export async function getMonthMatrix(year: number, month: number) {
  const from = calendarDate(year, month, 1)
  const to = calendarDate(year, month + 1, 1)
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()

  const vehicles = await db.vehicle.findMany({
    where: { deletedAt: null, status: 'ACTIVE' },
    orderBy: { alias: 'asc' },
    include: {
      assignments: { where: { isCurrent: true }, take: 1, include: { driver: true } },
      workedDays: { where: { date: { gte: from, lt: to } }, select: { date: true, status: true, notes: true } },
    },
  })

  const rows: MatrixRow[] = vehicles.map((v) => {
    const byDay = new Map(v.workedDays.map((w) => [new Date(w.date).getUTCDate(), w]))
    const days: MatrixCell[] = Array.from({ length: daysInMonth }, (_, i) => {
      const w = byDay.get(i + 1)
      return { status: w?.status ?? null, notes: w?.notes ?? null }
    })
    const driver = v.assignments[0]?.driver
    return {
      vehicleId: v.id,
      plate: v.plate,
      alias: v.alias,
      conductor: driver ? `${driver.firstName} ${driver.lastName}`.trim() : null,
      days,
    }
  })

  return { year, month, daysInMonth, rows }
}

// ─────────────────────────── Marcar un día ───────────────────────────

export async function setWorkedDay(input: SetWorkedDayInput, actorId: string) {
  const date = parseCalendarDate(input.date)
  const vehicle = await db.vehicle.findUnique({ where: { id: input.vehicleId }, select: { id: true } })
  if (!vehicle) throw AppError.validation('Vehículo no encontrado')

  await db.workedDay.upsert({
    where: { vehicleId_date: { vehicleId: input.vehicleId, date } },
    update: { status: input.status, notes: input.notes ?? null, createdById: actorId },
    create: { vehicleId: input.vehicleId, date, status: input.status, notes: input.notes ?? null, createdById: actorId },
  })
  await writeAudit({
    actorId,
    action: 'workedday.set',
    entity: 'WorkedDay',
    entityId: `${input.vehicleId}:${input.date}`,
    after: { status: input.status },
  })
}

/** Quita la marca de un día (borra la fila WorkedDay si existe). */
export async function deleteWorkedDay(input: DeleteWorkedDayInput, actorId: string) {
  const date = parseCalendarDate(input.date)
  const { count } = await db.workedDay.deleteMany({
    where: { vehicleId: input.vehicleId, date },
  })
  if (count > 0) {
    await writeAudit({
      actorId,
      action: 'workedday.clear',
      entity: 'WorkedDay',
      entityId: `${input.vehicleId}:${input.date}`,
    })
  }
}

// ─────────────────────────── Hoy: qué falta marcar ───────────────────────────

export async function getTodayPending(): Promise<number> {
  const today = calendarDate(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth() + 1,
    new Date().getUTCDate(),
  )
  const [active, marked] = await Promise.all([
    db.vehicle.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
    db.workedDay.count({ where: { date: today } }),
  ])
  return Math.max(active - marked, 0)
}

// ─────────────────────────── Aplicar descuento de la semana ───────────────────────────

/** Cuenta los días NOT_WORKED/WORKSHOP de una semana ISO y aplica un descuento
 *  proporcional (cuota / 6 por día) a la cuota de esa semana. Idempotente por la
 *  nota del ajuste. */
export async function applyWeekAdjustment(vehicleId: string, weekStartIso: string, actorId: string) {
  const weekStart = isoWeekStart(parseCalendarDate(weekStartIso))
  const weekEnd = new Date(weekStart)
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 7)

  const assignment = await db.vehicleAssignment.findFirst({
    where: { vehicleId, isCurrent: true },
    select: { id: true, weeklyRate: true },
  })
  if (!assignment) throw AppError.validation('El vehículo no tiene asignación vigente')

  const dias = await db.workedDay.count({
    where: { vehicleId, date: { gte: weekStart, lt: weekEnd }, status: { in: NO_WORK } },
  })
  if (dias === 0) throw AppError.validation('No hay días no trabajados en esa semana')

  const wc = await db.weeklyCharge.findUnique({
    where: { assignmentId_weekStart: { assignmentId: assignment.id, weekStart } },
    include: { adjustments: { select: { kind: true } } },
  })
  if (!wc) throw AppError.validation('Esa semana todavía no tiene cuota generada')
  if (wc.adjustments.some((a) => a.kind === 'DIA_NO_TRABAJADO')) {
    throw AppError.conflict('Esa semana ya tiene el descuento por días no trabajados')
  }

  const monto = -Math.round((assignment.weeklyRate / 6) * dias)
  await addChargeAdjustment(
    wc.id,
    { amount: monto, reason: `${dias} ${AJUSTE_TAG} (semana del ${toCalendarISO(weekStart)})`, kind: 'DIA_NO_TRABAJADO' },
    actorId,
  )
  return { dias, monto }
}

// ─────────────────────────── Reporte de operación ───────────────────────────

export interface OperationRow {
  plate: string
  alias: string
  worked: number
  notWorked: number
  workshop: number
  holiday: number
  registrados: number
  disponibilidad: number | null // % worked / (worked + notWorked + workshop)
  ajustes: number // Σ ChargeAdjustment negativos por días no trabajados
}

export async function getOperationReport(months = 6): Promise<OperationRow[]> {
  const now = new Date()
  const from = calendarDate(now.getUTCFullYear(), now.getUTCMonth() + 1 - months, 1)

  const vehicles = await db.vehicle.findMany({
    where: { deletedAt: null },
    orderBy: { alias: 'asc' },
    include: {
      workedDays: { where: { date: { gte: from } }, select: { status: true } },
      assignments: {
        select: {
          weeklyCharges: {
            where: { weekStart: { gte: from } },
            select: { adjustments: { select: { amount: true, kind: true } } },
          },
        },
      },
    },
  })

  return vehicles
    .map((v) => {
      const count = (s: WorkedStatus) => v.workedDays.filter((w) => w.status === s).length
      const worked = count('WORKED')
      const notWorked = count('NOT_WORKED')
      const workshop = count('WORKSHOP')
      const holiday = count('HOLIDAY')
      const base = worked + notWorked + workshop
      const ajustes = v.assignments
        .flatMap((a) => a.weeklyCharges)
        .flatMap((c) => c.adjustments)
        .filter((a) => a.kind === 'DIA_NO_TRABAJADO')
        .reduce((s, a) => s + a.amount, 0)
      return {
        plate: v.plate,
        alias: v.alias,
        worked,
        notWorked,
        workshop,
        holiday,
        registrados: worked + notWorked + workshop + holiday,
        disponibilidad: base > 0 ? Math.round((worked / base) * 100) : null,
        ajustes,
      }
    })
    .filter((r) => r.registrados > 0)
}
