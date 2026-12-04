import { db } from '@/lib/db'
import type { ChargeStatus } from '@prisma/client'
import { daysUntil } from '@/domain/date'

const nombre = (d: { firstName: string; lastName: string } | null) =>
  d ? `${d.firstName} ${d.lastName}`.trim() : null
const UNPAID: ChargeStatus[] = ['PENDING', 'PARTIAL']

export interface SemanaCartera {
  weekStart: Date
  amountDue: number
  amountPaid: number
  falta: number
  status: ChargeStatus
}
export interface CarteraCarro {
  plate: string
  alias: string
  conductor: string | null
  saldo: number
  semanas: SemanaCartera[]
}

/** Cartera semana a semana de cada asignación vigente. */
export async function getCarteraHistorica(): Promise<{ total: number; carros: CarteraCarro[] }> {
  const assignments = await db.vehicleAssignment.findMany({
    where: { isCurrent: true },
    include: {
      vehicle: { select: { plate: true, alias: true } },
      driver: { select: { firstName: true, lastName: true } },
      weeklyCharges: {
        orderBy: { weekStart: 'asc' },
        select: { weekStart: true, amountDue: true, amountPaid: true, status: true },
      },
    },
  })

  const carros = assignments
    .map((a) => {
      const semanas = a.weeklyCharges
        .filter((c) => UNPAID.includes(c.status))
        .map((c) => ({
          weekStart: c.weekStart,
          amountDue: c.amountDue,
          amountPaid: c.amountPaid,
          falta: c.amountDue - c.amountPaid,
          status: c.status,
        }))
      return {
        plate: a.vehicle.plate,
        alias: a.vehicle.alias,
        conductor: nombre(a.driver),
        saldo: semanas.reduce((s, w) => s + w.falta, 0),
        semanas,
      }
    })
    .filter((c) => c.semanas.length > 0)
    .sort((x, y) => y.saldo - x.saldo)

  return { total: carros.reduce((s, c) => s + c.saldo, 0), carros }
}

export interface AgingBucket {
  label: string
  monto: number
  semanas: number
}

/** Lo pendiente agrupado por antigüedad desde el día de pago de cada semana. */
export async function getAging(): Promise<AgingBucket[]> {
  const charges = await db.weeklyCharge.findMany({
    where: { status: { in: UNPAID } },
    include: { assignment: { select: { paymentWeekday: true, isCurrent: true } } },
  })

  const buckets: AgingBucket[] = [
    { label: '0–7 días', monto: 0, semanas: 0 },
    { label: '8–14 días', monto: 0, semanas: 0 },
    { label: '15–30 días', monto: 0, semanas: 0 },
    { label: '+30 días', monto: 0, semanas: 0 },
  ]

  for (const c of charges) {
    if (!c.assignment.isCurrent) continue
    const falta = c.amountDue - c.amountPaid
    if (falta <= 0) continue
    const due = new Date(c.weekStart)
    due.setUTCDate(due.getUTCDate() + ((c.assignment.paymentWeekday ?? 1) - 1))
    const atraso = -daysUntil(due)
    const i = atraso <= 7 ? 0 : atraso <= 14 ? 1 : atraso <= 30 ? 2 : 3
    buckets[i].monto += falta
    buckets[i].semanas += 1
  }
  return buckets
}

export interface CumplimientoRow {
  conductor: string | null
  plate: string
  semanasTotal: number
  semanasCompletas: number
  pct: number
  atrasoPromedio: number // días
  semanasConDeuda: number
}

/** Cumplimiento de pago por conductor (asignación vigente). */
export async function getCumplimientoConductor(): Promise<CumplimientoRow[]> {
  const assignments = await db.vehicleAssignment.findMany({
    where: { isCurrent: true },
    include: {
      vehicle: { select: { plate: true } },
      driver: { select: { firstName: true, lastName: true } },
      weeklyCharges: {
        select: {
          amountDue: true,
          amountPaid: true,
          status: true,
          weekStart: true,
          payments: { where: { deletedAt: null }, select: { date: true } },
        },
      },
    },
  })

  return assignments
    .map((a) => {
      const wcs = a.weeklyCharges
      const completas = wcs.filter((c) => c.status === 'PAID').length
      const conDeuda = wcs.filter((c) => c.amountDue - c.amountPaid > 0).length
      // atraso = días entre el fin de la semana y el primer pago
      const atrasos = wcs
        .filter((c) => c.payments.length > 0)
        .map((c) => {
          const firstPay = c.payments.reduce((min, p) => (p.date < min ? p.date : min), c.payments[0].date)
          const semanaFin = new Date(c.weekStart)
          semanaFin.setUTCDate(semanaFin.getUTCDate() + 6)
          return Math.max(0, Math.round((+firstPay - +semanaFin) / 86_400_000))
        })
      const atrasoPromedio = atrasos.length
        ? Math.round(atrasos.reduce((s, n) => s + n, 0) / atrasos.length)
        : 0
      return {
        conductor: nombre(a.driver),
        plate: a.vehicle.plate,
        semanasTotal: wcs.length,
        semanasCompletas: completas,
        pct: wcs.length ? Math.round((completas / wcs.length) * 100) : 0,
        atrasoPromedio,
        semanasConDeuda: conDeuda,
      }
    })
    .sort((x, y) => y.pct - x.pct)
}
