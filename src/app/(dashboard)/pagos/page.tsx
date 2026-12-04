import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { getCarteraSemanal } from '@/lib/services/payments'
import { getCuotaStatusFlota } from '@/lib/services/cuota-status'
import { toCalendarISO } from '@/domain/date'
import { formatCurrency, formatDate } from '@/lib/utils'
import { PagosTabs } from '@/components/pagos/PagosTabs'
import { CarteraTable } from '@/components/pagos/CarteraTable'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'

interface Props {
  searchParams: Promise<{ weekStart?: string }>
}

function shiftWeek(iso: string, deltaWeeks: number): string {
  const d = new Date(`${iso}T12:00:00.000Z`)
  d.setUTCDate(d.getUTCDate() + deltaWeeks * 7)
  return d.toISOString().slice(0, 10)
}

export default async function PagosPage({ searchParams }: Props) {
  await requireCan('payments:read')
  const { weekStart: weekStartParam } = await searchParams

  const [cartera, cuotas] = await Promise.all([getCarteraSemanal(weekStartParam), getCuotaStatusFlota()])
  const weekIso = toCalendarISO(cartera.weekStart)
  const totalAcumulado = cuotas.reduce((s, c) => s + c.totalAdeudadoNeto, 0)

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Pagos</h1>
        <Link href="/pagos/nuevo">
          <Button size="sm" className="gap-1.5">
            <Plus className="h-4 w-4" /> Registrar pago
          </Button>
        </Link>
      </div>

      <PagosTabs active="/pagos" />

      <div className="flex items-center justify-between">
        <Link href={`/pagos?weekStart=${shiftWeek(weekIso, -1)}`} className="text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <p className="text-sm font-medium">Semana del {formatDate(cartera.weekStart)}</p>
        <Link href={`/pagos?weekStart=${shiftWeek(weekIso, 1)}`} className="text-muted-foreground hover:text-foreground">
          <ChevronRight className="h-5 w-5" />
        </Link>
      </div>

      <div className={cartera.porCobrar > 0 ? 'bg-red-50 rounded-xl p-5' : 'bg-emerald-50 rounded-xl p-5'}>
        <p
          className={
            cartera.porCobrar > 0
              ? 'text-xs font-medium text-red-700 uppercase tracking-wide'
              : 'text-xs font-medium text-emerald-700 uppercase tracking-wide'
          }
        >
          Por cobrar esta semana
        </p>
        <p
          className={
            cartera.porCobrar > 0 ? 'text-3xl font-bold text-red-800 mt-1' : 'text-3xl font-bold text-emerald-800 mt-1'
          }
        >
          {formatCurrency(cartera.porCobrar)}
        </p>
        <p className={cartera.porCobrar > 0 ? 'text-xs text-red-700 mt-1' : 'text-xs text-emerald-700 mt-1'}>
          {cartera.enMora === 0
            ? 'Todos los carros al día'
            : `${cartera.enMora} carro${cartera.enMora === 1 ? '' : 's'} sin pagar · ${cartera.alDia} al día`}
        </p>
        {totalAcumulado > cartera.porCobrar && (
          <p className={cartera.porCobrar > 0 ? 'text-xs text-red-700 mt-2' : 'text-xs text-emerald-700 mt-2'}>
            Acumulado (todas las semanas atrasadas): <span className="font-semibold">{formatCurrency(totalAcumulado)}</span>
          </p>
        )}
      </div>

      <CarteraTable filas={cartera.filas} weekStart={weekIso} cuotas={cuotas} />
    </div>
  )
}
