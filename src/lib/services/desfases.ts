import { db } from '@/lib/db'
import type { ChargeStatus, TxKind } from '@prisma/client'
import { isoWeekStart, toCalendarISO } from '@/domain/date'

// Desfase = cartera del CONDUCTOR/SOCIO ACTUAL de cada carro:
// Σ(amountDue − amountPaid) sobre las cuotas semanales no saldadas
// (status PENDING o PARTIAL) de la asignación vigente.
//
// La deuda de conductores anteriores (otra asignación, otra cuota) NO entra:
// se cobra por separado, no se le carga al conductor actual.
// Todo el cálculo vive aquí; las páginas solo orquestan.

const UNPAID: ChargeStatus[] = ['PENDING', 'PARTIAL']
const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const MAX_WEEKS = 200 // cap defensivo para el cálculo de huecos

/** Una transacción cuenta como "por confirmar" si viene de un import con monto
 *  provisional/pendiente/a confirmar, o si es un gasto/mantenimiento en $0.
 *  `desde` acota al periodo de la asignación vigente. */
function porConfirmarWhere(vehicleId: string, desde: Date | null) {
  const i = { mode: 'insensitive' as const }
  return {
    vehicleId,
    deletedAt: null,
    ...(desde ? { date: { gte: desde } } : {}),
    OR: [
      { notes: { contains: 'provisional', ...i } },
      { notes: { contains: 'pendiente', ...i } },
      { notes: { contains: 'confirmar', ...i } },
      { amount: 0, kind: { in: ['EXPENSE', 'MAINTENANCE'] as TxKind[] } },
    ],
  }
}

export interface DesfaseRow {
  vehicleId: string
  plate: string
  alias: string
  conductor: string | null
  saldo: number
  semanasConDeuda: number
  semanasSinRegistro: number
  pendientesPorConfirmar: number
  ultimaCuota: Date | null
}

export interface DesfasesResumen {
  totalSaldo: number
  vehiculosConDeuda: number
  filas: DesfaseRow[]
}

/** Cuenta los lunes ISO sin WeeklyCharge entre la primera y la última cuota. */
function contarHuecos(weekStarts: Date[]): { count: number; isos: string[] } {
  if (weekStarts.length < 2) return { count: 0, isos: [] }
  const present = new Set(weekStarts.map((d) => toCalendarISO(d)))
  const first = isoWeekStart(weekStarts[0]).getTime()
  const last = isoWeekStart(weekStarts[weekStarts.length - 1]).getTime()
  const isos: string[] = []
  for (let t = first, i = 0; t <= last && i < MAX_WEEKS; t += WEEK_MS, i++) {
    const iso = toCalendarISO(new Date(t))
    if (!present.has(iso)) isos.push(iso)
  }
  return { count: isos.length, isos }
}

export async function getDesfases(): Promise<DesfasesResumen> {
  const vehicles = await db.vehicle.findMany({
    where: { deletedAt: null },
    orderBy: { alias: 'asc' },
    include: {
      assignments: { where: { isCurrent: true }, take: 1, include: { driver: true } },
      weeklyCharges: {
        orderBy: { weekStart: 'asc' },
        select: { assignmentId: true, weekStart: true, amountDue: true, amountPaid: true, status: true },
      },
    },
  })

  const filas: DesfaseRow[] = await Promise.all(
    vehicles.map(async (v) => {
      const asignacion = v.assignments[0] ?? null
      // Solo las cuotas de la asignación vigente (conductor/socio actual).
      const charges = asignacion
        ? v.weeklyCharges.filter((c) => c.assignmentId === asignacion.id)
        : []
      const unpaid = charges.filter((c) => UNPAID.includes(c.status))
      const saldo = unpaid.reduce((s, c) => s + (c.amountDue - c.amountPaid), 0)
      const huecos = contarHuecos(charges.map((c) => c.weekStart))
      const pendientesPorConfirmar = await db.transaction.count({
        where: porConfirmarWhere(v.id, asignacion?.startDate ?? null),
      })
      const driver = asignacion?.driver
      return {
        vehicleId: v.id,
        plate: v.plate,
        alias: v.alias,
        conductor: driver ? `${driver.firstName} ${driver.lastName}`.trim() : null,
        saldo,
        semanasConDeuda: unpaid.length,
        semanasSinRegistro: huecos.count,
        pendientesPorConfirmar,
        ultimaCuota: charges.at(-1)?.weekStart ?? null,
      }
    })
  )

  filas.sort((a, b) => b.saldo - a.saldo)

  return {
    totalSaldo: filas.reduce((s, f) => s + f.saldo, 0),
    vehiculosConDeuda: filas.filter((f) => f.saldo > 0).length,
    filas,
  }
}

export interface SemanaDesfase {
  weekStart: Date
  base: number
  amountDue: number
  amountPaid: number
  falta: number
  status: ChargeStatus
}

export interface PorConfirmar {
  id: string
  date: Date
  kind: TxKind
  amount: number
  notes: string | null
}

export interface VehicleDesfase {
  saldo: number
  semanasConDeuda: number
  pendientesPorConfirmar: number
  desde: Date | null
  semanas: SemanaDesfase[]
  sinRegistro: string[]
  porConfirmar: PorConfirmar[]
}

export async function getVehicleDesfase(vehicleId: string): Promise<VehicleDesfase> {
  const asignacion = await db.vehicleAssignment.findFirst({
    where: { vehicleId, isCurrent: true },
    select: { id: true, startDate: true },
  })

  const [charges, porConfirmar] = await Promise.all([
    db.weeklyCharge.findMany({
      where: { vehicleId, ...(asignacion ? { assignmentId: asignacion.id } : { id: { in: [] } }) },
      orderBy: { weekStart: 'asc' },
      select: { weekStart: true, baseAmount: true, amountDue: true, amountPaid: true, status: true },
    }),
    db.transaction.findMany({
      where: porConfirmarWhere(vehicleId, asignacion?.startDate ?? null),
      orderBy: { date: 'asc' },
      select: { id: true, date: true, kind: true, amount: true, notes: true },
    }),
  ])

  const noSaldadas = charges.filter((c) => UNPAID.includes(c.status))
  const semanas: SemanaDesfase[] = noSaldadas.map((c) => ({
    weekStart: c.weekStart,
    base: c.baseAmount,
    amountDue: c.amountDue,
    amountPaid: c.amountPaid,
    falta: c.amountDue - c.amountPaid,
    status: c.status,
  }))

  return {
    saldo: semanas.reduce((s, w) => s + w.falta, 0),
    semanasConDeuda: semanas.length,
    pendientesPorConfirmar: porConfirmar.length,
    desde: asignacion?.startDate ?? null,
    semanas,
    sinRegistro: contarHuecos(charges.map((c) => c.weekStart)).isos,
    porConfirmar,
  }
}
