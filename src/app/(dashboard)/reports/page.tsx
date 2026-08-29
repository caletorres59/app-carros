import { db } from '@/lib/db'
import { auth } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'
import { MonthlyBarChart, VehicleBreakdown, ExpenseAlert } from '@/components/reports/ReportsCharts'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

const MONTH_NAMES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

function monthLabel(year: number, month: number) {
  return `${MONTH_NAMES[month - 1]} ${year}`
}

function toMonthParam(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

interface Props {
  searchParams: Promise<{ month?: string }>
}

export default async function ReportsPage({ searchParams }: Props) {
  await auth()
  const { month: monthParam } = await searchParams

  // ─── Selección de mes ─────────────────────────────────────────────────
  const now = new Date()

  // Por defecto: último mes con datos
  const lastTx = await db.transaction.findFirst({ orderBy: { date: 'desc' }, select: { date: true } })
  const defaultDate = lastTx ? new Date(lastTx.date) : now

  const [selYear, selMonth] = monthParam
    ? monthParam.split('-').map(Number)
    : [defaultDate.getFullYear(), defaultDate.getMonth() + 1]

  const prevDate = new Date(selYear, selMonth - 2, 1)
  const nextDate = new Date(selYear, selMonth,     1)
  const prevParam = toMonthParam(prevDate.getFullYear(), prevDate.getMonth() + 1)
  const nextParam = toMonthParam(nextDate.getFullYear(), nextDate.getMonth() + 1)
  const isCurrentMonth = selYear === now.getFullYear() && selMonth === now.getMonth() + 1

  const monthStart = new Date(selYear, selMonth - 1, 1)
  const monthEnd   = new Date(selYear, selMonth,     1)

  // ─── Queries paralelas ────────────────────────────────────────────────
  const [txMonth, vehicles, allTx] = await Promise.all([
    // Transacciones del mes seleccionado
    db.transaction.findMany({
      where: { date: { gte: monthStart, lt: monthEnd } },
      include: { vehicle: { select: { plate: true, alias: true } } },
      orderBy: { date: 'asc' },
    }),
    db.vehicle.findMany({ orderBy: { alias: 'asc' } }),
    // TODAS las transacciones para la gráfica histórica completa
    db.transaction.findMany({
      select: { date: true, type: true, amount: true },
      orderBy: { date: 'asc' },
    }),
  ])

  // ─── Totales del mes seleccionado ─────────────────────────────────────
  const monthIncome  = txMonth.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0)
  const monthExpense = txMonth.filter(t => t.type !== 'INCOME').reduce((s, t) => s + t.amount, 0)
  const monthBalance = monthIncome - monthExpense

  // ─── Datos por vehículo ───────────────────────────────────────────────
  const vehicleData = vehicles.map(v => {
    const vTx = txMonth.filter(t => t.vehicle.plate === v.plate)
    const inc = vTx.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0)
    const exp = vTx.filter(t => t.type !== 'INCOME').reduce((s, t) => s + t.amount, 0)
    return { plate: v.plate, alias: v.alias, income: inc, expense: exp, balance: inc - exp }
  }).filter(v => v.income > 0 || v.expense > 0)

  // ─── Gráfica: historial completo agrupado por mes ─────────────────────
  const monthlyMap = new Map<string, { income: number; expense: number }>()

  for (const t of allTx) {
    const d   = new Date(t.date)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    if (!monthlyMap.has(key)) monthlyMap.set(key, { income: 0, expense: 0 })
    const entry = monthlyMap.get(key)!
    if (t.type === 'INCOME') entry.income  += t.amount
    else                     entry.expense += t.amount
  }

  // Asegura que el mes seleccionado aparezca aunque esté vacío
  const selKey = toMonthParam(selYear, selMonth)
  if (!monthlyMap.has(selKey)) monthlyMap.set(selKey, { income: 0, expense: 0 })

  const monthlyData = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, v]) => {
      const [y, m] = key.split('-').map(Number)
      return { month: `${MONTH_NAMES[m - 1]} ${String(y).slice(2)}`, income: v.income, expense: v.expense }
    })

  // ─── Promedio de gastos (últimos 3 meses con datos previos al seleccionado) ──
  const sortedKeys = Array.from(monthlyMap.keys()).sort()
  const selIdx     = sortedKeys.indexOf(selKey)
  const prev3      = selIdx > 0 ? sortedKeys.slice(Math.max(0, selIdx - 3), selIdx) : []
  const avgExpense = prev3.length > 0
    ? Math.round(prev3.reduce((s, k) => s + (monthlyMap.get(k)?.expense ?? 0), 0) / prev3.length)
    : 0

  // Rango de datos disponibles
  const firstKey = sortedKeys.find(k => (monthlyMap.get(k)?.income ?? 0) + (monthlyMap.get(k)?.expense ?? 0) > 0)
  const lastKey  = [...sortedKeys].reverse().find(k => (monthlyMap.get(k)?.income ?? 0) + (monthlyMap.get(k)?.expense ?? 0) > 0)
  const [fy, fm] = (firstKey ?? '').split('-').map(Number)
  const [ly, lm] = (lastKey  ?? '').split('-').map(Number)

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">

      {/* Encabezado */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reportes</h1>
          {firstKey && (
            <p className="text-xs text-muted-foreground mt-1">
              Historial desde <span className="font-medium">{monthLabel(fy, fm)}</span>
              {' '}hasta <span className="font-medium">{monthLabel(ly, lm)}</span>
            </p>
          )}
        </div>
        <Link
          href="/reports/global"
          className="text-xs font-medium bg-primary text-primary-foreground px-3 py-1.5 rounded-lg hover:opacity-90 transition-opacity"
        >
          Reporte global
        </Link>
      </div>

      {/* Gráfica completa */}
      <div className="bg-background rounded-xl p-4 shadow-sm">
        <h2 className="text-sm font-semibold mb-4">Ingresos vs Gastos — historial completo</h2>
        {allTx.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Sin datos</p>
        ) : (
          <MonthlyBarChart data={monthlyData} />
        )}
      </div>

      {/* Selector de mes */}
      <div>
        <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-2">Detalle por mes</p>
        <div className="flex items-center gap-2">
          <Link href={`/reports?month=${prevParam}`} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <span className="text-base font-semibold min-w-[130px] text-center">
            {monthLabel(selYear, selMonth)}
          </span>
          <Link
            href={`/reports?month=${nextParam}`}
            className={cn('p-1.5 rounded-lg hover:bg-muted transition-colors', isCurrentMonth && 'pointer-events-none opacity-30')}
          >
            <ChevronRight className="h-5 w-5" />
          </Link>
          {!isCurrentMonth && (
            <Link href="/reports" className="ml-2 text-xs text-primary hover:underline">Más reciente</Link>
          )}
        </div>
      </div>

      {/* Alerta gastos anormales */}
      <ExpenseAlert avg={avgExpense} current={monthExpense} />

      {/* Resumen del mes */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-emerald-50 rounded-xl p-4">
          <p className="text-xs font-medium text-emerald-700 uppercase tracking-wide mb-1">Ingresos</p>
          <p className="text-lg font-bold text-emerald-800 leading-tight">{formatCurrency(monthIncome)}</p>
        </div>
        <div className="bg-red-50 rounded-xl p-4">
          <p className="text-xs font-medium text-red-700 uppercase tracking-wide mb-1">Gastos</p>
          <p className="text-lg font-bold text-red-800 leading-tight">{formatCurrency(monthExpense)}</p>
        </div>
        <div className={cn('rounded-xl p-4', monthBalance >= 0 ? 'bg-blue-50' : 'bg-orange-50')}>
          <p className={cn('text-xs font-medium uppercase tracking-wide mb-1', monthBalance >= 0 ? 'text-blue-700' : 'text-orange-700')}>Balance</p>
          <p className={cn('text-lg font-bold leading-tight', monthBalance >= 0 ? 'text-blue-800' : 'text-orange-800')}>
            {monthBalance >= 0 ? '+' : ''}{formatCurrency(monthBalance)}
          </p>
        </div>
      </div>

      {/* Por vehículo */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
          Detalle por vehículo — {monthLabel(selYear, selMonth)}
        </h2>
        {vehicleData.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted-foreground">Sin transacciones este mes</div>
        ) : (
          <VehicleBreakdown rows={vehicleData} />
        )}
      </div>

    </div>
  )
}
