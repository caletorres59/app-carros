import { db } from '@/lib/db'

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
