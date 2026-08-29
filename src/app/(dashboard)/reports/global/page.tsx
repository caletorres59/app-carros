import { db } from '@/lib/db'
import { auth } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'
import { VehicleBarChart, IncomePieChart } from '@/components/reports/GlobalCharts'
import { MonthlyBarChart } from '@/components/reports/ReportsCharts'
import Link from 'next/link'
import { ArrowLeft, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'

const MONTH_NAMES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

function effColor(ratio: number) {
  if (ratio <= 0.4)  return { bg: 'bg-emerald-50', text: 'text-emerald-800', badge: 'bg-emerald-100 text-emerald-800', label: 'Eficiente' }
  if (ratio <= 0.6)  return { bg: 'bg-amber-50',   text: 'text-amber-800',   badge: 'bg-amber-100 text-amber-800',   label: 'Moderado' }
  return               { bg: 'bg-red-50',     text: 'text-red-800',     badge: 'bg-red-100 text-red-800',     label: 'Alto costo' }
}

export default async function GlobalReportPage() {
  await auth()

  const [vehicles, allTx] = await Promise.all([
    db.vehicle.findMany({ orderBy: { alias: 'asc' } }),
    db.transaction.findMany({
      select: { date: true, type: true, amount: true, pendingAmount: true, vehicleId: true },
      orderBy: { date: 'asc' },
    }),
  ])

  if (allTx.length === 0) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        <p>Sin datos para analizar.</p>
        <Link href="/reports" className="text-primary hover:underline text-sm mt-2 inline-block">← Volver a reportes</Link>
      </div>
    )
  }

  // ─── Totales globales ──────────────────────────────────────────────────────
  const totalIncome  = allTx.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0)
  const totalExpense = allTx.filter(t => t.type !== 'INCOME').reduce((s, t) => s + t.amount, 0)
  const totalBalance = totalIncome - totalExpense
  const globalRatio  = totalIncome > 0 ? totalExpense / totalIncome : 0
  const totalPending = allTx.reduce((s, t) => s + t.pendingAmount, 0)
  const totalTx      = allTx.length

  // ─── Por vehículo ──────────────────────────────────────────────────────────
  const vehicleStats = vehicles.map(v => {
    const vTx  = allTx.filter(t => t.vehicleId === v.id)
    const inc  = vTx.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0)
    const exp  = vTx.filter(t => t.type !== 'INCOME').reduce((s, t) => s + t.amount, 0)
    const maint = vTx.filter(t => t.type === 'MAINTENANCE').reduce((s, t) => s + t.amount, 0)
    const ratio = inc > 0 ? exp / inc : 0
    return { ...v, income: inc, expense: exp, maintenance: maint, balance: inc - exp, ratio, txCount: vTx.length }
  })

  const bestVehicle  = [...vehicleStats].sort((a, b) => b.balance - a.balance)[0]
  const worstVehicle = [...vehicleStats].sort((a, b) => a.ratio - b.ratio).reverse()[0]

  // ─── Datos mensuales ───────────────────────────────────────────────────────
  const monthlyMap = new Map<string, { income: number; expense: number }>()
  for (const t of allTx) {
    const d   = new Date(t.date)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    if (!monthlyMap.has(key)) monthlyMap.set(key, { income: 0, expense: 0 })
    const e = monthlyMap.get(key)!
    if (t.type === 'INCOME') e.income  += t.amount
    else                     e.expense += t.amount
  }

  const monthlyArr = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, v]) => {
      const [y, m] = key.split('-').map(Number)
      return { key, month: `${MONTH_NAMES[m - 1]} ${String(y).slice(2)}`, ...v }
    })

  const monthsWithData   = monthlyArr.filter(m => m.income > 0 || m.expense > 0)
  const avgMonthlyIncome = monthsWithData.length > 0
    ? Math.round(monthsWithData.reduce((s, m) => s + m.income, 0) / monthsWithData.length)
    : 0
  const avgMonthlyExpense = monthsWithData.length > 0
    ? Math.round(monthsWithData.reduce((s, m) => s + m.expense, 0) / monthsWithData.length)
    : 0

  const bestMonth  = [...monthsWithData].sort((a, b) => b.income - a.income)[0]
  const worstMonth = [...monthsWithData].sort((a, b) => (b.expense / (b.income || 1)) - (a.expense / (a.income || 1)))[0]

  // Período
  const firstMonth = monthlyArr[0]
  const lastMonth  = monthlyArr[monthlyArr.length - 1]
  const [fy, fm] = firstMonth.key.split('-').map(Number)
  const [ly, lm] = lastMonth.key.split('-').map(Number)

  // Datos para gráficas
  const vehicleBarData = vehicleStats.map(v => ({ alias: v.alias, income: v.income, expense: v.expense, balance: v.balance }))
  const vehiclePieData = vehicleStats.map(v => ({ alias: v.alias, value: v.income }))

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-8">

      {/* Header */}
      <div>
        <Link href="/reports" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-3">
          <ArrowLeft className="h-4 w-4" /> Reportes
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Reporte Global</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {MONTH_NAMES[fm - 1]} {fy} — {MONTH_NAMES[lm - 1]} {ly} · {totalTx} transacciones
        </p>
      </div>

      {/* KPIs principales */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-emerald-50 rounded-xl p-5">
          <p className="text-xs font-medium text-emerald-700 uppercase tracking-wide">Ingresos totales</p>
          <p className="text-2xl font-bold text-emerald-800 mt-1">{formatCurrency(totalIncome)}</p>
          <p className="text-xs text-emerald-600 mt-1">~{formatCurrency(avgMonthlyIncome)}/mes</p>
        </div>
        <div className="bg-red-50 rounded-xl p-5">
          <p className="text-xs font-medium text-red-700 uppercase tracking-wide">Gastos totales</p>
          <p className="text-2xl font-bold text-red-800 mt-1">{formatCurrency(totalExpense)}</p>
          <p className="text-xs text-red-600 mt-1">~{formatCurrency(avgMonthlyExpense)}/mes</p>
        </div>
        <div className="bg-blue-50 rounded-xl p-5">
          <p className="text-xs font-medium text-blue-700 uppercase tracking-wide">Balance neto</p>
          <p className="text-2xl font-bold text-blue-800 mt-1">{formatCurrency(totalBalance)}</p>
          <p className="text-xs text-blue-600 mt-1">{Math.round((1 - globalRatio) * 100)}% de margen</p>
        </div>
        <div className="bg-violet-50 rounded-xl p-5">
          <p className="text-xs font-medium text-violet-700 uppercase tracking-wide">Ratio de gastos</p>
          <p className="text-2xl font-bold text-violet-800 mt-1">{Math.round(globalRatio * 100)}%</p>
          <p className="text-xs text-violet-600 mt-1">de los ingresos van a gastos</p>
        </div>
      </div>

      {totalPending > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
          Pendiente por cobrar: <span className="font-semibold">{formatCurrency(totalPending)}</span>
        </div>
      )}

      {/* Insights automáticos */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Análisis</h2>
        <div className="grid gap-2">
          <Insight
            icon={<TrendingUp className="h-4 w-4 text-emerald-600" />}
            bg="bg-emerald-50"
            text={`Mejor balance: ${bestVehicle.alias} (${bestVehicle.plate}) con ${formatCurrency(bestVehicle.balance)} neto — solo ${Math.round(bestVehicle.ratio * 100)}% de costos sobre ingresos.`}
          />
          <Insight
            icon={<TrendingDown className="h-4 w-4 text-red-600" />}
            bg="bg-red-50"
            text={`Mayor carga de costos: ${worstVehicle.alias} (${worstVehicle.plate}) — el ${Math.round(worstVehicle.ratio * 100)}% de sus ingresos se va en gastos${worstVehicle.maintenance > 0 ? `, incluyendo ${formatCurrency(worstVehicle.maintenance)} en mantenimiento` : ''}.`}
          />
          <Insight
            icon={<TrendingUp className="h-4 w-4 text-blue-600" />}
            bg="bg-blue-50"
            text={`Mejor mes en ingresos: ${bestMonth.month} con ${formatCurrency(bestMonth.income)} recaudados.`}
          />
          <Insight
            icon={<TrendingDown className="h-4 w-4 text-amber-600" />}
            bg="bg-amber-50"
            text={`Mes de mayor proporción de gastos: ${worstMonth.month} — ${formatCurrency(worstMonth.expense)} en gastos sobre ${formatCurrency(worstMonth.income)} de ingresos.`}
          />
          <Insight
            icon={<Minus className="h-4 w-4 text-violet-600" />}
            bg="bg-violet-50"
            text={`Promedio mensual neto: ${formatCurrency(avgMonthlyIncome - avgMonthlyExpense)} sobre ${monthsWithData.length} meses registrados.`}
          />
        </div>
      </div>

      {/* Gráfica de barras por vehículo */}
      <div className="bg-background rounded-xl p-4 shadow-sm">
        <h2 className="text-sm font-semibold mb-4">Ingresos vs Gastos por vehículo</h2>
        <VehicleBarChart data={vehicleBarData} />
      </div>

      {/* Distribución de ingresos (donut) */}
      <div className="bg-background rounded-xl p-4 shadow-sm">
        <h2 className="text-sm font-semibold mb-1">Distribución de ingresos por vehículo</h2>
        <p className="text-xs text-muted-foreground mb-4">% del total de {formatCurrency(totalIncome)}</p>
        <IncomePieChart data={vehiclePieData} />
      </div>

      {/* Tendencia mensual */}
      <div className="bg-background rounded-xl p-4 shadow-sm">
        <h2 className="text-sm font-semibold mb-4">Tendencia mensual — historial completo</h2>
        <MonthlyBarChart data={monthlyArr} />
      </div>

      {/* Tabla por vehículo */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
          Rentabilidad por vehículo
        </h2>
        <div className="space-y-2">
          {vehicleStats.sort((a, b) => b.balance - a.balance).map(v => {
            const eff = effColor(v.ratio)
            return (
              <div key={v.id} className={cn('rounded-xl p-4 shadow-sm', eff.bg)}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold">{v.plate}</span>
                    <span className="text-xs text-muted-foreground">{v.alias}</span>
                    <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', eff.badge)}>
                      {eff.label}
                    </span>
                  </div>
                  <span className={cn('font-bold text-sm', eff.text)}>
                    {formatCurrency(v.balance)} neto
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-muted-foreground">Ingresos</p>
                    <p className="font-semibold text-emerald-700">{formatCurrency(v.income)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Gastos</p>
                    <p className="font-semibold text-red-700">{formatCurrency(v.expense)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Ratio</p>
                    <p className={cn('font-semibold', eff.text)}>{Math.round(v.ratio * 100)}% costos</p>
                  </div>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-white/60 overflow-hidden">
                  <div
                    className={cn('h-full rounded-full', v.ratio <= 0.4 ? 'bg-emerald-500' : v.ratio <= 0.6 ? 'bg-amber-400' : 'bg-red-500')}
                    style={{ width: `${Math.min(100, v.ratio * 100)}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

    </div>
  )
}

function Insight({ icon, text, bg }: { icon: React.ReactNode; text: string; bg: string }) {
  return (
    <div className={cn('flex items-start gap-3 rounded-xl px-4 py-3 text-sm', bg)}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <p className="text-foreground/80 leading-relaxed">{text}</p>
    </div>
  )
}
