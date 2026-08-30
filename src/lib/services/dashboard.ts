import { db } from '@/lib/db'
import { getDesfases } from '@/lib/services/desfases'
import { countOpenNovedades } from '@/lib/services/novedades'

/** Métricas del dashboard para OWNER/ADMIN. */
export async function getDashboard() {
  const now = new Date()
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))

  const [vehicles, txThisMonth, workedThisMonth, desfases, openNovedades] = await Promise.all([
    db.vehicle.findMany({
      where: { deletedAt: null },
      orderBy: { alias: 'asc' },
      include: {
        assignments: { where: { isCurrent: true }, take: 1, include: { driver: true } },
      },
    }),
    db.transaction.findMany({
      where: { deletedAt: null, date: { gte: monthStart, lt: monthEnd } },
      select: { direction: true, amount: true },
    }),
    db.workedDay.count({
      where: { date: { gte: monthStart, lt: monthEnd }, status: 'WORKED' },
    }),
    getDesfases(),
    countOpenNovedades(),
  ])

  const activeVehicles = vehicles
    .filter((v) => v.status === 'ACTIVE')
    .map((v) => ({ ...v, currentAssignment: v.assignments[0] ?? null }))

  const incomeMonth = txThisMonth
    .filter((t) => t.direction === 'IN')
    .reduce((s, t) => s + t.amount, 0)
  const expenseMonth = txThisMonth
    .filter((t) => t.direction === 'OUT')
    .reduce((s, t) => s + t.amount, 0)

  return {
    activeVehicles,
    txCount: txThisMonth.length,
    incomeMonth,
    expenseMonth,
    workedThisMonth,
    totalSaldo: desfases.totalSaldo,
    vehiculosConDeuda: desfases.vehiculosConDeuda,
    openNovedades,
  }
}
