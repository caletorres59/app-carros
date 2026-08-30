import { db } from '@/lib/db'
import { daysUntil } from '@/domain/date'

// Toda la lógica de agregación de /reports y /reports/global vive aquí.
// Convención: ingreso = direction IN · gasto = direction OUT.

const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

type MiniTx = { date: Date; direction: 'IN' | 'OUT'; kind: string; amount: number; vehicleId: string; pendingAmount: number }

function monthKey(d: Date) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}
function monthLabelFromKey(key: string) {
  const [y, m] = key.split('-').map(Number)
  return `${MONTH_NAMES[m - 1]} ${String(y).slice(2)}`
}

function groupByMonth(txs: MiniTx[]) {
  const map = new Map<string, { income: number; expense: number }>()
  for (const t of txs) {
    const key = monthKey(new Date(t.date))
    if (!map.has(key)) map.set(key, { income: 0, expense: 0 })
    const e = map.get(key)!
    if (t.direction === 'IN') e.income += t.amount
    else e.expense += t.amount
  }
  return map
}

// ─────────────────────────── Reporte mensual ───────────────────────────

export async function getMonthlyReport(monthParam?: string) {
  const now = new Date()
  const lastTx = await db.transaction.findFirst({
    where: { deletedAt: null },
    orderBy: { date: 'desc' },
    select: { date: true },
  })
  const defaultDate = lastTx ? new Date(lastTx.date) : now
  const [selYear, selMonth] = monthParam
    ? monthParam.split('-').map(Number)
    : [defaultDate.getUTCFullYear(), defaultDate.getUTCMonth() + 1]

  const monthStart = new Date(Date.UTC(selYear, selMonth - 1, 1))
  const monthEnd = new Date(Date.UTC(selYear, selMonth, 1))

  const [txMonth, vehicles, allTx] = await Promise.all([
    db.transaction.findMany({
      where: { deletedAt: null, date: { gte: monthStart, lt: monthEnd } },
      include: { vehicle: { select: { plate: true, alias: true } } },
      orderBy: { date: 'asc' },
    }),
    db.vehicle.findMany({ where: { deletedAt: null }, orderBy: { alias: 'asc' } }),
    db.transaction.findMany({
      where: { deletedAt: null },
      select: { date: true, direction: true, kind: true, amount: true, vehicleId: true, pendingAmount: true },
      orderBy: { date: 'asc' },
    }),
  ])

  const monthIncome = txMonth.filter((t) => t.direction === 'IN').reduce((s, t) => s + t.amount, 0)
  const monthExpense = txMonth.filter((t) => t.direction === 'OUT').reduce((s, t) => s + t.amount, 0)

  const vehicleData = vehicles
    .map((v) => {
      const vTx = txMonth.filter((t) => t.vehicle.plate === v.plate)
      const income = vTx.filter((t) => t.direction === 'IN').reduce((s, t) => s + t.amount, 0)
      const expense = vTx.filter((t) => t.direction === 'OUT').reduce((s, t) => s + t.amount, 0)
      return { plate: v.plate, alias: v.alias, income, expense, balance: income - expense }
    })
    .filter((v) => v.income > 0 || v.expense > 0)

  const monthlyMap = groupByMonth(allTx as MiniTx[])
  const selKey = `${selYear}-${String(selMonth).padStart(2, '0')}`
  if (!monthlyMap.has(selKey)) monthlyMap.set(selKey, { income: 0, expense: 0 })

  const monthlyData = [...monthlyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, v]) => ({ month: monthLabelFromKey(key), income: v.income, expense: v.expense }))

  const sortedKeys = [...monthlyMap.keys()].sort()
  const selIdx = sortedKeys.indexOf(selKey)
  const prev3 = selIdx > 0 ? sortedKeys.slice(Math.max(0, selIdx - 3), selIdx) : []
  const avgExpense = prev3.length
    ? Math.round(prev3.reduce((s, k) => s + (monthlyMap.get(k)?.expense ?? 0), 0) / prev3.length)
    : 0

  const withData = sortedKeys.filter(
    (k) => (monthlyMap.get(k)?.income ?? 0) + (monthlyMap.get(k)?.expense ?? 0) > 0
  )
  const firstKey = withData[0]
  const lastKey = withData[withData.length - 1]

  return {
    selYear,
    selMonth,
    monthName: `${MONTH_NAMES[selMonth - 1]} ${selYear}`,
    isCurrentMonth: selYear === now.getUTCFullYear() && selMonth === now.getUTCMonth() + 1,
    monthIncome,
    monthExpense,
    monthBalance: monthIncome - monthExpense,
    vehicleData,
    monthlyData,
    avgExpense,
    hasData: allTx.length > 0,
    range: firstKey && lastKey ? { first: monthLabelFromKey(firstKey), last: monthLabelFromKey(lastKey) } : null,
  }
}

// ─────────────────────────── Reporte global ───────────────────────────

export async function getGlobalReport() {
  const [vehicles, allTx] = await Promise.all([
    db.vehicle.findMany({ where: { deletedAt: null }, orderBy: { alias: 'asc' } }),
    db.transaction.findMany({
      where: { deletedAt: null },
      select: { date: true, direction: true, kind: true, amount: true, pendingAmount: true, vehicleId: true },
      orderBy: { date: 'asc' },
    }),
  ])

  if (allTx.length === 0) return null

  const totalIncome = allTx.filter((t) => t.direction === 'IN').reduce((s, t) => s + t.amount, 0)
  const totalExpense = allTx.filter((t) => t.direction === 'OUT').reduce((s, t) => s + t.amount, 0)
  const totalPending = allTx.reduce((s, t) => s + t.pendingAmount, 0)
  const globalRatio = totalIncome > 0 ? totalExpense / totalIncome : 0

  const vehicleStats = vehicles.map((v) => {
    const vTx = allTx.filter((t) => t.vehicleId === v.id)
    const income = vTx.filter((t) => t.direction === 'IN').reduce((s, t) => s + t.amount, 0)
    const expense = vTx.filter((t) => t.direction === 'OUT').reduce((s, t) => s + t.amount, 0)
    const maintenance = vTx.filter((t) => t.kind === 'MAINTENANCE').reduce((s, t) => s + t.amount, 0)
    const ratio = income > 0 ? expense / income : 0
    return { id: v.id, plate: v.plate, alias: v.alias, income, expense, maintenance, balance: income - expense, ratio, txCount: vTx.length }
  })

  const bestVehicle = [...vehicleStats].sort((a, b) => b.balance - a.balance)[0]
  const worstVehicle = [...vehicleStats].sort((a, b) => b.ratio - a.ratio)[0]

  const monthlyMap = groupByMonth(allTx as MiniTx[])
  const monthlyArr = [...monthlyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, v]) => ({ key, month: monthLabelFromKey(key), ...v }))

  const withData = monthlyArr.filter((m) => m.income > 0 || m.expense > 0)
  const avgMonthlyIncome = withData.length
    ? Math.round(withData.reduce((s, m) => s + m.income, 0) / withData.length)
    : 0
  const avgMonthlyExpense = withData.length
    ? Math.round(withData.reduce((s, m) => s + m.expense, 0) / withData.length)
    : 0
  const bestMonth = [...withData].sort((a, b) => b.income - a.income)[0]
  const worstMonth = [...withData].sort(
    (a, b) => b.expense / (b.income || 1) - a.expense / (a.income || 1)
  )[0]

  const first = monthlyArr[0]
  const last = monthlyArr[monthlyArr.length - 1]

  return {
    totalIncome,
    totalExpense,
    totalBalance: totalIncome - totalExpense,
    totalPending,
    totalTx: allTx.length,
    globalRatio,
    vehicleStats,
    bestVehicle,
    worstVehicle,
    monthlyArr,
    avgMonthlyIncome,
    avgMonthlyExpense,
    bestMonth,
    worstMonth,
    periodLabel: `${first.month} — ${last.month}`,
    vehicleBarData: vehicleStats.map((v) => ({ alias: v.alias, income: v.income, expense: v.expense, balance: v.balance })),
    vehiclePieData: vehicleStats.map((v) => ({ alias: v.alias, value: v.income })),
  }
}

// ─────────────────────────── Mantenimiento ───────────────────────────

export async function getMaintenanceReport() {
  const [vehicles, maints] = await Promise.all([
    db.vehicle.findMany({ where: { deletedAt: null }, orderBy: { alias: 'asc' } }),
    db.maintenance.findMany({
      orderBy: { date: 'desc' },
      include: {
        vehicle: { select: { plate: true, alias: true, currentKm: true } },
        transaction: {
          select: { documentLinks: { select: { document: { select: { id: true } } } } },
        },
      },
    }),
  ])

  const porVehiculo = vehicles
    .map((v) => {
      const rows = maints.filter((m) => m.vehicleId === v.id)
      const total = rows.reduce((s, m) => s + m.cost, 0)
      const byCat = new Map<string, number>()
      for (const m of rows) byCat.set(m.category, (byCat.get(m.category) ?? 0) + m.cost)
      return {
        plate: v.plate,
        alias: v.alias,
        total,
        intervenciones: rows.length,
        categorias: [...byCat.entries()].map(([cat, monto]) => ({ cat, monto })).sort((a, b) => b.monto - a.monto),
      }
    })
    .filter((v) => v.intervenciones > 0)
    .sort((a, b) => b.total - a.total)

  const categoriasTotal = new Map<string, number>()
  for (const m of maints) categoriasTotal.set(m.category, (categoriasTotal.get(m.category) ?? 0) + m.cost)

  const proximos = maints
    .filter((m) => m.nextServiceKm || m.nextServiceDate)
    .map((m) => ({
      plate: m.vehicle.plate,
      category: m.category,
      nextKm: m.nextServiceKm,
      currentKm: m.vehicle.currentKm,
      faltanKm: m.nextServiceKm && m.vehicle.currentKm ? m.nextServiceKm - m.vehicle.currentKm : null,
      nextDate: m.nextServiceDate,
      diasParaFecha: m.nextServiceDate ? daysUntil(m.nextServiceDate) : null,
    }))

  const historial = maints.map((m) => ({
    id: m.id,
    plate: m.vehicle.plate,
    date: m.date,
    category: m.category,
    description: m.description,
    cost: m.cost,
    vendorName: m.vendorName,
    docId: m.transaction?.documentLinks[0]?.document.id ?? null,
  }))

  return {
    total: maints.reduce((s, m) => s + m.cost, 0),
    porVehiculo,
    categoriasBar: [...categoriasTotal.entries()].map(([cat, monto]) => ({ cat, monto })).sort((a, b) => b.monto - a.monto),
    proximos,
    historial,
  }
}

// ─────────────────────────── Novedades ───────────────────────────

const NOV_CAT_LABEL: Record<string, string> = {
  ACCIDENTE: 'Accidente', MECANICO: 'Falla mecánica', MULTA: 'Multa', DOCUMENTO: 'Documento',
  COMBUSTIBLE: 'Combustible', ROBO_VANDALISMO: 'Robo / vandalismo', OTRO: 'Otro',
}

export async function getNovedadesReport() {
  const novedades = await db.novedad.findMany({
    include: {
      vehicle: { select: { plate: true, alias: true } },
      driver: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: 'asc' },
  })

  const porEstado = { ABIERTA: 0, EN_REVISION: 0, RESUELTA: 0 } as Record<string, number>
  const resolTimes: number[] = []
  const byCat = new Map<string, number>()
  const byVeh = new Map<string, number>()
  const byMonth = new Map<string, number>()

  for (const n of novedades) {
    porEstado[n.status] = (porEstado[n.status] ?? 0) + 1
    byCat.set(n.category, (byCat.get(n.category) ?? 0) + 1)
    byVeh.set(n.vehicle.plate, (byVeh.get(n.vehicle.plate) ?? 0) + 1)
    const mk = `${n.createdAt.getUTCFullYear()}-${String(n.createdAt.getUTCMonth() + 1).padStart(2, '0')}`
    byMonth.set(mk, (byMonth.get(mk) ?? 0) + 1)
    if (n.resolvedAt) resolTimes.push((+n.resolvedAt - +n.createdAt) / 86_400_000)
  }

  const tiempoPromedio = resolTimes.length
    ? Math.round((resolTimes.reduce((s, n) => s + n, 0) / resolTimes.length) * 10) / 10
    : null

  return {
    total: novedades.length,
    porEstado,
    tiempoPromedioDias: tiempoPromedio,
    porCategoria: [...byCat.entries()].map(([k, v]) => ({ cat: NOV_CAT_LABEL[k] ?? k, n: v })).sort((a, b) => b.n - a.n),
    porVehiculo: [...byVeh.entries()].map(([plate, n]) => ({ plate, n })).sort((a, b) => b.n - a.n),
    tendencia: [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, n]) => ({ mes: monthLabelFromKey(k), n })),
  }
}

// ─────────────────────────── Legal ───────────────────────────

const DOC_LABEL: Record<string, string> = {
  SOAT: 'SOAT', TECNO: 'Tecnomecánica', PROPERTY_CARD: 'Tarjeta de propiedad',
  INSURANCE_POLICY: 'Póliza', OTHER: 'Otro',
}

export async function getLegalReport() {
  const [docs, contracts] = await Promise.all([
    db.vehicleDocument.findMany({
      where: { expiryDate: { not: null } },
      include: { vehicle: { select: { plate: true, alias: true } } },
    }),
    db.driverContract.findMany({
      where: { status: 'ACTIVE' },
      include: {
        driver: { select: { firstName: true, lastName: true } },
        vehicle: { select: { plate: true } },
      },
    }),
  ])

  const clasificar = (dias: number) =>
    dias < 0 ? 'vencida' : dias <= 7 ? 'critica' : dias <= 30 ? 'proxima' : 'vigente'

  const documentos = docs
    .map((d) => {
      const dias = daysUntil(d.expiryDate!)
      return {
        plate: d.vehicle.plate,
        alias: d.vehicle.alias,
        tipo: DOC_LABEL[d.docKind] ?? d.docKind,
        expiry: d.expiryDate!,
        dias,
        estado: clasificar(dias),
      }
    })
    .sort((a, b) => a.dias - b.dias)

  const contratos = contracts.map((c) => ({
    conductor: `${c.driver.firstName} ${c.driver.lastName}`.trim(),
    plate: c.vehicle?.plate ?? null,
    startDate: c.startDate,
    endDate: c.endDate,
    diasParaFin: c.endDate ? daysUntil(c.endDate) : null,
    sinDocumento: c.documentId === null,
  }))

  return {
    documentos,
    resumen: {
      vencidas: documentos.filter((d) => d.estado === 'vencida').length,
      criticas: documentos.filter((d) => d.estado === 'critica').length,
      proximas: documentos.filter((d) => d.estado === 'proxima').length,
    },
    contratos,
  }
}

// ─────────────────────────── Scorecard por conductor ───────────────────────────

export async function getDriverScorecards() {
  const assignments = await db.vehicleAssignment.findMany({
    where: { isCurrent: true },
    include: {
      vehicle: { select: { plate: true, alias: true, id: true } },
      driver: { select: { id: true, firstName: true, lastName: true } },
      weeklyCharges: { select: { status: true, amountDue: true, amountPaid: true } },
    },
  })

  const now = new Date()
  const mesInicio = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))

  return Promise.all(
    assignments.map(async (a) => {
      const [novedades, diasTrabajados] = await Promise.all([
        db.novedad.count({ where: { driverId: a.driverId } }),
        db.workedDay.count({ where: { vehicleId: a.vehicle.id, status: 'WORKED', date: { gte: mesInicio } } }),
      ])
      const wcs = a.weeklyCharges
      const completas = wcs.filter((c) => c.status === 'PAID').length
      const conDeuda = wcs.filter((c) => c.amountDue - c.amountPaid > 0).length
      const semanasEnFlota = Math.round((+now - +a.startDate) / (86_400_000 * 7))
      return {
        conductor: `${a.driver.firstName} ${a.driver.lastName}`.trim(),
        plate: a.vehicle.plate,
        alias: a.vehicle.alias,
        cumplimientoPct: wcs.length ? Math.round((completas / wcs.length) * 100) : 0,
        semanasConDeuda: conDeuda,
        novedades,
        diasTrabajadosMes: diasTrabajados,
        semanasEnFlota,
      }
    }),
  )
}
