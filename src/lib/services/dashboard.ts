import { db } from '@/lib/db'
import type { Role } from '@prisma/client'
import { getDesfases } from '@/lib/services/desfases'
import { getCarteraSemanal } from '@/lib/services/payments'
import { countOpenNovedades } from '@/lib/services/novedades'
import { countPendingApprovals } from '@/lib/services/approvals'
import { daysUntil } from '@/domain/date'

export interface DashboardAlert {
  tipo: 'soat' | 'factura' | 'contrato' | 'mora' | 'aprobacion'
  texto: string
  href: string
}

/** Métricas del dashboard para OWNER/ADMIN. */
export async function getDashboard(userId?: string, role?: Role) {
  const now = new Date()
  const y = now.getUTCFullYear()
  const mo = now.getUTCMonth()
  const monthStart = new Date(Date.UTC(y, mo, 1))
  const monthEnd = new Date(Date.UTC(y, mo + 1, 1))
  const prevStart = new Date(Date.UTC(y, mo - 1, 1))

  const [
    vehicles,
    txThisMonth,
    txPrevMonth,
    workedThisMonth,
    desfases,
    cartera,
    openNovedades,
    vehicleDocs,
    gastosSinFactura,
    contratosSinDoc,
  ] = await Promise.all([
    db.vehicle.findMany({
      where: { deletedAt: null },
      orderBy: { alias: 'asc' },
      include: { assignments: { where: { isCurrent: true }, take: 1, include: { driver: true } } },
    }),
    db.transaction.findMany({
      where: { deletedAt: null, date: { gte: monthStart, lt: monthEnd } },
      select: { direction: true, amount: true, vehicleId: true, kind: true },
    }),
    db.transaction.findMany({
      where: { deletedAt: null, date: { gte: prevStart, lt: monthStart } },
      select: { direction: true, amount: true },
    }),
    db.workedDay.count({ where: { date: { gte: monthStart, lt: monthEnd }, status: 'WORKED' } }),
    getDesfases(),
    getCarteraSemanal(),
    countOpenNovedades(),
    db.vehicleDocument.findMany({
      where: { expiryDate: { not: null } },
      include: { vehicle: { select: { plate: true } } },
    }),
    // Solo gastos registrados en la app (source='manual'): a esos se les puede
    // adjuntar la factura. Los históricos importados sin factura no son accionables.
    db.transaction.count({
      where: {
        deletedAt: null,
        kind: { in: ['EXPENSE', 'MAINTENANCE'] },
        source: 'manual',
        documentLinks: { none: {} },
      },
    }),
    db.driverContract.count({ where: { status: 'ACTIVE', documentId: null } }),
  ])

  const misUltimos = userId
    ? await db.transaction.findMany({
        where: { deletedAt: null, createdById: userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { vehicle: { select: { plate: true } } },
      })
    : []

  const activeVehicles = vehicles
    .filter((v) => v.status === 'ACTIVE')
    .map((v) => ({ ...v, currentAssignment: v.assignments[0] ?? null }))

  const sumIn = (rows: { direction: string; amount: number }[]) =>
    rows.filter((t) => t.direction === 'IN').reduce((s, t) => s + t.amount, 0)
  const sumOut = (rows: { direction: string; amount: number }[]) =>
    rows.filter((t) => t.direction === 'OUT').reduce((s, t) => s + t.amount, 0)

  const incomeMonth = sumIn(txThisMonth)
  const incomePrevMonth = sumIn(txPrevMonth)

  const plateById = new Map(vehicles.map((v) => [v.id, { plate: v.plate, alias: v.alias }]))
  const ingresosPorCarro = [...plateById.entries()]
    .map(([id, v]) => ({
      ...v,
      monto: txThisMonth
        .filter((t) => t.vehicleId === id && t.kind === 'PAYMENT')
        .reduce((s, t) => s + t.amount, 0),
    }))
    .filter((r) => r.monto > 0)
    .sort((a, b) => b.monto - a.monto)

  // ── Alertas ──
  const alertas: DashboardAlert[] = []
  for (const d of vehicleDocs) {
    if (!d.expiryDate) continue
    const dias = daysUntil(d.expiryDate)
    // Próximo a vencer (30 días) o vencido hace poco (90). Fechas muy viejas
    // suelen ser datos provisionales del seed → no las mostramos.
    if (dias <= 30 && dias >= -90) {
      const label = d.docKind === 'SOAT' ? 'SOAT' : d.docKind === 'TECNO' ? 'Tecnomecánica' : d.docKind
      alertas.push({
        tipo: 'soat',
        texto:
          dias < 0
            ? `${label} de ${d.vehicle.plate} vencido hace ${-dias} días`
            : `${label} de ${d.vehicle.plate} vence en ${dias} días`,
        href: `/vehicles/${d.vehicle.plate}`,
      })
    }
  }
  if (cartera.enMora > 0) {
    alertas.push({
      tipo: 'mora',
      texto: `${cartera.enMora} carro${cartera.enMora === 1 ? '' : 's'} sin pagar esta semana`,
      href: '/pagos',
    })
  }
  if (gastosSinFactura > 0) {
    alertas.push({
      tipo: 'factura',
      texto: `${gastosSinFactura} gasto${gastosSinFactura === 1 ? '' : 's'} sin factura`,
      href: '/transactions',
    })
  }
  if (contratosSinDoc > 0) {
    alertas.push({
      tipo: 'contrato',
      texto: `${contratosSinDoc} contrato${contratosSinDoc === 1 ? '' : 's'} activo sin documento`,
      href: '/contratos',
    })
  }
  if (role === 'OWNER') {
    const pendientes = await countPendingApprovals()
    if (pendientes > 0) {
      alertas.push({
        tipo: 'aprobacion',
        texto: `${pendientes} descuento${pendientes === 1 ? '' : 's'} a la cuota esperando tu aprobación`,
        href: '/aprobaciones',
      })
    }
  }

  return {
    activeVehicles,
    txCount: txThisMonth.length,
    incomeMonth,
    incomePrevMonth,
    expenseMonth: sumOut(txThisMonth),
    workedThisMonth,
    totalSaldo: desfases.totalSaldo,
    vehiculosConDeuda: desfases.vehiculosConDeuda,
    porCobrarSemana: cartera.porCobrar,
    carrosEnMora: cartera.enMora,
    ingresosPorCarro,
    alertas,
    openNovedades,
    misUltimos: misUltimos.map((t) => ({
      id: t.id,
      plate: t.vehicle.plate,
      kind: t.kind,
      amount: t.amount,
      date: t.date,
    })),
  }
}
