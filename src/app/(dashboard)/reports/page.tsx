import { auth } from '@/lib/auth'
import { getMonthlyReport } from '@/lib/services/reports'
import { formatCurrency, cn } from '@/lib/utils'
import { MonthlyBarChart, VehicleBreakdown, ExpenseAlert } from '@/components/reports/ReportsCharts'
import { Card, CardContent } from '@/components/ui/card'
import Link from 'next/link'
import {
  ChevronLeft, ChevronRight, Wallet, Wrench, Bell, ShieldCheck, CalendarDays, Users, BarChart2, CalendarRange,
} from 'lucide-react'

const CATEGORIAS = [
  { href: '/reports/global', label: 'Global', desc: 'Rentabilidad por carro, mejor/peor', icon: BarChart2 },
  { href: '/reports/cartera', label: 'Cartera y cobro', desc: 'Aging, cumplimiento por conductor', icon: Wallet },
  { href: '/reports/semanas', label: 'Semana a semana', desc: 'Cuota cobrada/debida por carro, cada semana', icon: CalendarRange },
  { href: '/reports/mantenimiento', label: 'Mantenimiento', desc: 'Gasto por carro y categoría, próximos', icon: Wrench },
  { href: '/reports/novedades', label: 'Novedades', desc: 'Tiempos de resolución, tendencia', icon: Bell },
  { href: '/reports/legal', label: 'Legal', desc: 'SOAT, tecno y contratos', icon: ShieldCheck },
  { href: '/reports/operacion', label: 'Operación', desc: 'Días trabajados, disponibilidad', icon: CalendarDays },
  { href: '/reports/conductores', label: 'Conductores', desc: 'Scorecard por conductor', icon: Users },
]

function toMonthParam(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

interface Props {
  searchParams: Promise<{ month?: string }>
}

export default async function ReportsPage({ searchParams }: Props) {
  await auth()
  const { month: monthParam } = await searchParams
  const r = await getMonthlyReport(monthParam)

  const prevDate = new Date(Date.UTC(r.selYear, r.selMonth - 2, 1))
  const nextDate = new Date(Date.UTC(r.selYear, r.selMonth, 1))
  const prevParam = toMonthParam(prevDate.getUTCFullYear(), prevDate.getUTCMonth() + 1)
  const nextParam = toMonthParam(nextDate.getUTCFullYear(), nextDate.getUTCMonth() + 1)

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reportes</h1>
          {r.range && (
            <p className="text-xs text-muted-foreground mt-1">
              Historial desde <span className="font-medium">{r.range.first}</span> hasta{' '}
              <span className="font-medium">{r.range.last}</span>
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {CATEGORIAS.map((c) => (
          <Link key={c.href} href={c.href}>
            <Card className="border-0 shadow-sm hover:shadow-md transition-shadow h-full">
              <CardContent className="p-4">
                <c.icon className="h-4 w-4 text-primary mb-2" />
                <p className="text-sm font-semibold">{c.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{c.desc}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="bg-background rounded-xl p-4 shadow-sm">
        <h2 className="text-sm font-semibold mb-4">Ingresos vs Gastos — historial completo</h2>
        {!r.hasData ? (
          <p className="text-sm text-muted-foreground text-center py-8">Sin datos</p>
        ) : (
          <MonthlyBarChart data={r.monthlyData} />
        )}
      </div>

      <div>
        <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-2">Detalle por mes</p>
        <div className="flex items-center gap-2">
          <Link href={`/reports?month=${prevParam}`} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <span className="text-base font-semibold min-w-[130px] text-center">{r.monthName}</span>
          <Link
            href={`/reports?month=${nextParam}`}
            className={cn('p-1.5 rounded-lg hover:bg-muted transition-colors', r.isCurrentMonth && 'pointer-events-none opacity-30')}
          >
            <ChevronRight className="h-5 w-5" />
          </Link>
          {!r.isCurrentMonth && (
            <Link href="/reports" className="ml-2 text-xs text-primary hover:underline">Más reciente</Link>
          )}
        </div>
      </div>

      <ExpenseAlert avg={r.avgExpense} current={r.monthExpense} />

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-emerald-50 rounded-xl p-4">
          <p className="text-xs font-medium text-emerald-700 uppercase tracking-wide mb-1">Ingresos</p>
          <p className="text-lg font-bold text-emerald-800 leading-tight">{formatCurrency(r.monthIncome)}</p>
        </div>
        <div className="bg-red-50 rounded-xl p-4">
          <p className="text-xs font-medium text-red-700 uppercase tracking-wide mb-1">Gastos</p>
          <p className="text-lg font-bold text-red-800 leading-tight">{formatCurrency(r.monthExpense)}</p>
        </div>
        <div className={cn('rounded-xl p-4', r.monthBalance >= 0 ? 'bg-blue-50' : 'bg-orange-50')}>
          <p className={cn('text-xs font-medium uppercase tracking-wide mb-1', r.monthBalance >= 0 ? 'text-blue-700' : 'text-orange-700')}>Balance</p>
          <p className={cn('text-lg font-bold leading-tight', r.monthBalance >= 0 ? 'text-blue-800' : 'text-orange-800')}>
            {r.monthBalance >= 0 ? '+' : ''}{formatCurrency(r.monthBalance)}
          </p>
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
          Detalle por vehículo — {r.monthName}
        </h2>
        {r.vehicleData.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted-foreground">Sin transacciones este mes</div>
        ) : (
          <VehicleBreakdown rows={r.vehicleData} />
        )}
      </div>
    </div>
  )
}
