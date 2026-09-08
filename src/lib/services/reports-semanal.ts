import { db } from '@/lib/db'
import type { ChargeStatus } from '@prisma/client'
import { isoWeekStart, toCalendarISO } from '@/domain/date'

/** "Bombillos: $40.000" → "Bombillos". */
function conceptoDe(reason: string): string {
  return reason
    .split(/:\s*\$/)[0]
    .replace(/\s*\(semana del [^)]+\)\s*$/, '')
    .replace(/\s*\[tx:[^\]]+\]\s*$/, '')
    .trim()
}

// Reporte semana a semana desde que arrancó el negocio.
// Matriz: filas = semanas ISO (lunes), columnas = carros. Cada celda = lo debido
// y lo pagado de esa cuota semanal. Semana sin ningún dato = fila "Sin datos · $0".
// Estructura tabular: una fila del resultado = una fila de Excel (export futuro).

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const MAX_WEEKS = 400
const DEFAULT_WEEKS = 16 // vista por defecto (evita ~50 filas vacías del hueco 2025)

export interface DescuentoCelda {
  concepto: string
  monto: number // positivo
}

export interface CeldaSemana {
  amountDue: number
  amountPaid: number
  falta: number
  status: ChargeStatus
  descuentos: DescuentoCelda[]
}

export interface FilaSemana {
  weekStart: Date
  iso: string
  sinDatos: boolean
  totalPagado: number
  totalDebido: number
  celdas: (CeldaSemana | null)[] // alineado con `vehicles`
}

export interface ReporteSemanal {
  vehicles: { plate: string; alias: string }[]
  filas: FilaSemana[] // más reciente primero
  totalPagado: number
  desdeInicio: boolean
  semanasOcultas: number
}

export async function getReporteSemanal(opts: { full?: boolean } = {}): Promise<ReporteSemanal> {
  const charges = await db.weeklyCharge.findMany({
    orderBy: { weekStart: 'asc' },
    select: {
      weekStart: true,
      amountDue: true,
      amountPaid: true,
      status: true,
      vehicle: { select: { plate: true, alias: true } },
      adjustments: { select: { amount: true, reason: true } },
    },
  })

  // Carros que alguna vez tuvieron cuota, ordenados por alias.
  const vehMap = new Map<string, { plate: string; alias: string }>()
  for (const c of charges) vehMap.set(c.vehicle.plate, { plate: c.vehicle.plate, alias: c.vehicle.alias })
  const vehicles = [...vehMap.values()].sort((a, b) => a.alias.localeCompare(b.alias))
  const plateIdx = new Map(vehicles.map((v, i) => [v.plate, i]))

  // Cuota por (semana ISO, carro).
  const porSemana = new Map<string, Map<string, CeldaSemana>>()
  for (const c of charges) {
    const iso = toCalendarISO(isoWeekStart(c.weekStart))
    if (!porSemana.has(iso)) porSemana.set(iso, new Map())
    porSemana.get(iso)!.set(c.vehicle.plate, {
      amountDue: c.amountDue,
      amountPaid: c.amountPaid,
      falta: Math.max(0, c.amountDue - c.amountPaid),
      status: c.status,
      descuentos: c.adjustments
        .filter((adj) => adj.amount < 0)
        .map((adj) => ({ concepto: conceptoDe(adj.reason), monto: Math.abs(adj.amount) })),
    })
  }

  if (charges.length === 0) {
    return { vehicles, filas: [], totalPagado: 0, desdeInicio: true, semanasOcultas: 0 }
  }

  const primera = isoWeekStart(charges[0].weekStart).getTime()
  const ultima = isoWeekStart(new Date()).getTime()
  const totalSemanas = Math.min(MAX_WEEKS, Math.round((ultima - primera) / WEEK_MS) + 1)
  const mostrar = opts.full ? totalSemanas : Math.min(totalSemanas, DEFAULT_WEEKS)
  const semanasOcultas = totalSemanas - mostrar

  const filas: FilaSemana[] = []
  let totalPagado = 0
  for (let i = 0; i < mostrar; i++) {
    const t = ultima - i * WEEK_MS
    const weekStart = new Date(t)
    const iso = toCalendarISO(weekStart)
    const celdasMap = porSemana.get(iso)
    const celdas: (CeldaSemana | null)[] = vehicles.map(() => null)
    let totalPagadoSemana = 0
    let totalDebidoSemana = 0
    if (celdasMap) {
      for (const [plate, celda] of celdasMap) {
        const idx = plateIdx.get(plate)
        if (idx === undefined) continue
        celdas[idx] = celda
        totalPagadoSemana += celda.amountPaid
        totalDebidoSemana += celda.amountDue
      }
    }
    totalPagado += totalPagadoSemana
    filas.push({
      weekStart,
      iso,
      sinDatos: !celdasMap || celdasMap.size === 0,
      totalPagado: totalPagadoSemana,
      totalDebido: totalDebidoSemana,
      celdas,
    })
  }

  return { vehicles, filas, totalPagado, desdeInicio: !!opts.full, semanasOcultas: Math.max(0, semanasOcultas) }
}
