import { db } from '@/lib/db'
import type { ChargeStatus } from '@prisma/client'
import { isoWeekStart, weekdayDate, nextWeekday, daysUntil, toCalendarISO } from '@/domain/date'
import { WEEKDAY_LABEL } from '@/domain/labels'

// Semáforo de la cuota semanal — misma lógica para los 3 roles.
//
// La cuota vive en la asignación vigente (VehicleAssignment). Cada semana ISO
// tiene (o debería tener) una WeeklyCharge. El "día de pago" de la semana es
// weekStart + (paymentWeekday − 1).
//
// El conductor ve la cuota BRUTA (weeklyRate + adminFee): $330k normal, $240k el
// vinotinto (sociedad, sin fee). Owner/Admin ven además el neto (weeklyRate),
// que es lo que le llega a Cale.
//
// Deuda: cada semana anterior a la actual sin pagar suma su saldo COMPLETO; la
// semana en curso, si ya pasó el día de pago, suma saldo × min(díasAtraso,7)/7.

const PAID_STATES: ChargeStatus[] = ['PAID', 'WAIVED']

export type CuotaEstado = 'AL_DIA' | 'VENCE_HOY' | 'EN_MORA' | 'SIN_CONDUCTOR'
export type SemanaEstado = 'PAGADA' | 'PARCIAL' | 'PENDIENTE' | 'EN_CURSO'

export interface DescuentoSemana {
  concepto: string
  monto: number // positivo, para mostrar
}

export interface SemanaCuota {
  weekStart: Date
  dueDate: Date
  esActual: boolean
  numero: number // 1 = primera semana desde el ancla
  cuotaBaseBruta: number
  cuotaBaseNeta: number
  descuentos: DescuentoSemana[]
  descuentoPendiente: number // suma de descuentos en trámite (sin aprobar)
  cuotaAjustadaBruta: number
  cuotaAjustadaNeta: number
  pagadoBruto: number
  pagadoNeto: number
  saldoBruto: number
  saldoNeto: number
  estadoSemana: SemanaEstado
  diasAtraso: number
}

export interface CuotaStatus {
  vehicleId: string
  plate: string
  alias: string
  conductor: string | null
  paymentWeekday: number | null
  diaPagoLabel: string | null
  cuotaBruta: number
  cuotaNeta: number
  estado: CuotaEstado
  diasAtraso: number
  semanasAdeudadas: number
  totalAdeudado: number // bruto
  totalAdeudadoNeto: number // neto (weeklyRate), para la cartera de owner/admin
  descuentoPendienteTotal: number
  proximoPago: Date | null
  numeroSemanaActual: number
  semanas: SemanaCuota[] // todas desde el ancla, más vieja primero
}

const nombre = (d: { firstName: string; lastName: string } | null | undefined) =>
  d ? `${d.firstName} ${d.lastName}`.trim() : null

/** "Bombillos: $40.000" → "Bombillos". "2 días no trabajados (semana del …)" → "2 días no trabajados". */
function conceptoDe(reason: string): string {
  const sinMonto = reason.split(/:\s*\$/)[0]
  return sinMonto.replace(/\s*\(semana del [^)]+\)\s*$/, '').replace(/\s*\[tx:[^\]]+\]\s*$/, '').trim()
}

interface AdjRow {
  amount: number
  reason: string
}
interface ChargeRow {
  weekStart: Date
  baseAmount: number
  amountDue: number
  amountPaid: number
  status: ChargeStatus
  adjustments: AdjRow[]
}
interface AssignmentLike {
  weeklyRate: number
  adminFee: number
  paymentWeekday: number | null
  startDate: Date
  driver: { firstName: string; lastName: string } | null
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const MAX_WEEKS = 260

/** Ancla: lunes de la semana del último pago de la asignación (fallback: startDate). */
function anclaSemana(a: AssignmentLike, ultimoPago: Date | null): Date {
  return isoWeekStart(ultimoPago ?? a.startDate)
}

function computar(
  vehicle: { id: string; plate: string; alias: string },
  a: AssignmentLike | null,
  charges: ChargeRow[],
  ultimoPago: Date | null,
  pendientesPorSemana: Map<string, number>,
): CuotaStatus {
  const diaPagoLabel = a?.paymentWeekday ? WEEKDAY_LABEL[a.paymentWeekday].toLowerCase() : null
  const base = {
    vehicleId: vehicle.id,
    plate: vehicle.plate,
    alias: vehicle.alias,
    conductor: nombre(a?.driver),
    paymentWeekday: a?.paymentWeekday ?? null,
    diaPagoLabel,
  }

  if (!a || !a.paymentWeekday) {
    return {
      ...base,
      cuotaBruta: a ? a.weeklyRate + a.adminFee : 0,
      cuotaNeta: a?.weeklyRate ?? 0,
      estado: 'SIN_CONDUCTOR',
      diasAtraso: 0,
      semanasAdeudadas: 0,
      totalAdeudado: 0,
      totalAdeudadoNeto: 0,
      descuentoPendienteTotal: 0,
      proximoPago: null,
      numeroSemanaActual: 0,
      semanas: [],
    }
  }

  const cuotaBruta = a.weeklyRate + a.adminFee
  const ancla = anclaSemana(a, ultimoPago).getTime()
  const curWeek = isoWeekStart(new Date()).getTime()

  const chargeByWeek = new Map(charges.map((c) => [toCalendarISO(isoWeekStart(c.weekStart)), c]))

  const semanas: SemanaCuota[] = []
  let totalAdeudado = 0
  let totalAdeudadoNeto = 0
  let descuentoPendienteTotal = 0
  let numero = 0

  for (let t = ancla, i = 0; t <= curWeek && i < MAX_WEEKS; t += WEEK_MS, i++) {
    numero++
    const weekStart = new Date(t)
    const iso = toCalendarISO(weekStart)
    const esActual = t === curWeek
    const c = chargeByWeek.get(iso)
    const dueDate = weekdayDate(weekStart, a.paymentWeekday)
    const diasAtraso = Math.max(0, -daysUntil(dueDate))

    const descuentos: DescuentoSemana[] = (c?.adjustments ?? [])
      .filter((adj) => adj.amount < 0)
      .map((adj) => ({ concepto: conceptoDe(adj.reason), monto: Math.abs(adj.amount) }))
    const adjTotal = (c?.adjustments ?? []).reduce((s, adj) => s + adj.amount, 0)
    const descuentoPendiente = pendientesPorSemana.get(iso) ?? 0
    descuentoPendienteTotal += descuentoPendiente

    const cuotaAjustadaNeta = c ? Math.max(0, c.amountDue) : Math.max(0, a.weeklyRate + adjTotal)
    const cuotaAjustadaBruta = Math.max(0, cuotaBruta + adjTotal)
    const pagadoNeto = c?.amountPaid ?? 0
    const pagadoBruto = pagadoNeto > 0 ? pagadoNeto + a.adminFee : 0
    const pagadaFull = c ? PAID_STATES.includes(c.status) : false
    const saldoNeto = pagadaFull ? 0 : Math.max(0, cuotaAjustadaNeta - pagadoNeto)
    const saldoBruto = pagadaFull ? 0 : Math.max(0, cuotaAjustadaBruta - pagadoBruto)

    let estadoSemana: SemanaEstado
    if (saldoNeto <= 0) estadoSemana = 'PAGADA'
    else if (esActual && diasAtraso === 0) estadoSemana = 'EN_CURSO'
    else if (pagadoNeto > 0) estadoSemana = 'PARCIAL'
    else estadoSemana = 'PENDIENTE'

    // Acumulación de deuda
    if (saldoNeto > 0) {
      if (!esActual) {
        totalAdeudado += saldoBruto
        totalAdeudadoNeto += saldoNeto
      } else if (diasAtraso > 0) {
        const frac = Math.min(diasAtraso, 7) / 7
        totalAdeudado += saldoBruto * frac
        totalAdeudadoNeto += saldoNeto * frac
      }
    }

    semanas.push({
      weekStart,
      dueDate,
      esActual,
      numero,
      cuotaBaseBruta: cuotaBruta,
      cuotaBaseNeta: a.weeklyRate,
      descuentos,
      descuentoPendiente,
      cuotaAjustadaBruta,
      cuotaAjustadaNeta,
      pagadoBruto,
      pagadoNeto,
      saldoBruto,
      saldoNeto,
      estadoSemana,
      diasAtraso,
    })
  }

  totalAdeudado = Math.round(totalAdeudado)
  totalAdeudadoNeto = Math.round(totalAdeudadoNeto)

  const adeudadas = semanas.filter((s) => s.saldoNeto > 0)
  const semanasAdeudadas = adeudadas.length
  const diasAtrasoHeadline = adeudadas.length ? Math.max(...adeudadas.map((s) => s.diasAtraso)) : 0

  const semanaActual = semanas.find((s) => s.esActual) ?? null
  const hayMoraPasada = semanas.some((s) => !s.esActual && s.saldoNeto > 0)
  const venceHoy = !!semanaActual && semanaActual.diasAtraso === 0 && daysUntil(semanaActual.dueDate) === 0 && semanaActual.saldoNeto > 0
  const moraActual = !!semanaActual && semanaActual.diasAtraso > 0 && semanaActual.saldoNeto > 0

  const estado: CuotaEstado = hayMoraPasada || moraActual ? 'EN_MORA' : venceHoy ? 'VENCE_HOY' : 'AL_DIA'

  return {
    ...base,
    cuotaBruta,
    cuotaNeta: a.weeklyRate,
    estado,
    diasAtraso: diasAtrasoHeadline,
    semanasAdeudadas,
    totalAdeudado,
    totalAdeudadoNeto,
    descuentoPendienteTotal,
    proximoPago: nextWeekday(a.paymentWeekday),
    numeroSemanaActual: semanaActual?.numero ?? numero,
    semanas,
  }
}

async function ultimoPagoDe(assignmentId: string): Promise<Date | null> {
  const p = await db.transaction.findFirst({
    where: { assignmentId, kind: 'PAYMENT', deletedAt: null },
    orderBy: { date: 'desc' },
    select: { date: true },
  })
  return p?.date ?? null
}

/** Descuentos a la cuota en trámite (transacciones PENDING) agrupados por semana ISO. */
async function pendientesDe(vehicleId: string): Promise<Map<string, number>> {
  const txs = await db.transaction.findMany({
    where: { vehicleId, approvalStatus: 'PENDING', deletedAt: null },
    select: { date: true, amount: true },
  })
  const map = new Map<string, number>()
  for (const t of txs) {
    const iso = toCalendarISO(isoWeekStart(t.date))
    map.set(iso, (map.get(iso) ?? 0) + t.amount)
  }
  return map
}

const ASSIGNMENT_SELECT = {
  id: true,
  weeklyRate: true,
  adminFee: true,
  paymentWeekday: true,
  startDate: true,
  driver: { select: { firstName: true, lastName: true } },
} as const

const CHARGE_SELECT = {
  weekStart: true,
  baseAmount: true,
  amountDue: true,
  amountPaid: true,
  status: true,
  assignmentId: true,
  adjustments: { select: { amount: true, reason: true } },
} as const

/** Semáforo de cuota de un vehículo (portal del conductor, ficha del carro). */
export async function getCuotaStatus(vehicleId: string): Promise<CuotaStatus> {
  const vehicle = await db.vehicle.findUnique({
    where: { id: vehicleId },
    select: {
      id: true,
      plate: true,
      alias: true,
      assignments: { where: { isCurrent: true }, take: 1, select: ASSIGNMENT_SELECT },
      weeklyCharges: { orderBy: { weekStart: 'asc' }, select: CHARGE_SELECT },
    },
  })
  if (!vehicle) throw new Error(`Vehículo ${vehicleId} no existe`)

  const a = vehicle.assignments[0] ?? null
  const [ultimoPago, pendientes] = await Promise.all([
    a ? ultimoPagoDe(a.id) : Promise.resolve(null),
    pendientesDe(vehicle.id),
  ])
  const charges = a ? vehicle.weeklyCharges.filter((c) => c.assignmentId === a.id) : []
  return computar(vehicle, a, charges, ultimoPago, pendientes)
}

/** Semáforo de cuota de toda la flota (cartera de owner/admin). */
export async function getCuotaStatusFlota(): Promise<CuotaStatus[]> {
  const vehicles = await db.vehicle.findMany({
    where: { deletedAt: null, status: { in: ['ACTIVE', 'WORKSHOP'] } },
    orderBy: { alias: 'asc' },
    select: {
      id: true,
      plate: true,
      alias: true,
      assignments: { where: { isCurrent: true }, take: 1, select: ASSIGNMENT_SELECT },
      weeklyCharges: { orderBy: { weekStart: 'asc' }, select: CHARGE_SELECT },
    },
  })

  const rows = await Promise.all(
    vehicles.map(async (v) => {
      const a = v.assignments[0] ?? null
      const [ultimoPago, pendientes] = await Promise.all([
        a ? ultimoPagoDe(a.id) : Promise.resolve(null),
        pendientesDe(v.id),
      ])
      const charges = a ? v.weeklyCharges.filter((c) => c.assignmentId === a.id) : []
      return computar(v, a, charges, ultimoPago, pendientes)
    }),
  )

  return rows.sort((x, y) => y.totalAdeudado - x.totalAdeudado)
}
