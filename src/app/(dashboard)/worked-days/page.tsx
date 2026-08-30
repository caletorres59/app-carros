import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { getMonthMatrix } from '@/lib/services/worked-days'
import { WorkedDaysGrid } from '@/components/worked-days/WorkedDaysGrid'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

interface Props {
  searchParams: Promise<{ month?: string }>
}

export default async function WorkedDaysPage({ searchParams }: Props) {
  await requireCan('workedDays:read')
  const { month: monthParam } = await searchParams

  const now = new Date()
  let [year, month] = monthParam?.split('-').map(Number) ?? []
  if (!year || !month) {
    year = now.getUTCFullYear()
    month = now.getUTCMonth() + 1
  }

  const matrix = await getMonthMatrix(year, month)

  const prev = new Date(Date.UTC(year, month - 2, 1))
  const next = new Date(Date.UTC(year, month, 1))
  const p = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  const isCurrent = year === now.getUTCFullYear() && month === now.getUTCMonth() + 1

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6 pb-32 md:pb-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Días trabajados</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Marcá cada día por carro. El descuento de cuota se aplica con el botón.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Link href={`/worked-days?month=${p(prev)}`} className="p-1.5 rounded-lg hover:bg-muted">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <span className="text-base font-semibold min-w-[150px] text-center">
          {MONTHS[month - 1]} {year}
        </span>
        <Link
          href={`/worked-days?month=${p(next)}`}
          className={`p-1.5 rounded-lg hover:bg-muted ${isCurrent ? 'pointer-events-none opacity-30' : ''}`}
        >
          <ChevronRight className="h-5 w-5" />
        </Link>
        {!isCurrent && (
          <Link href="/worked-days" className="ml-2 text-xs text-primary hover:underline">
            Mes actual
          </Link>
        )}
      </div>

      {matrix.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center">Sin vehículos activos</p>
      ) : (
        <WorkedDaysGrid
          year={matrix.year}
          month={matrix.month}
          daysInMonth={matrix.daysInMonth}
          rows={matrix.rows}
        />
      )}
    </div>
  )
}
