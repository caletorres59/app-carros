import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { todayInBogota, isoWeekday } from '@/domain/date'
import { CheckCircle2, AlertTriangle } from 'lucide-react'
import { HistorialCuotas } from '@/components/pagos/HistorialCuotas'
import type { CuotaStatus } from '@/lib/services/cuota-status'

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

const TONE = {
  AL_DIA: { box: 'bg-emerald-50', text: 'text-emerald-800', sub: 'text-emerald-700' },
  VENCE_HOY: { box: 'bg-amber-50', text: 'text-amber-800', sub: 'text-amber-700' },
  EN_MORA: { box: 'bg-red-50', text: 'text-red-800', sub: 'text-red-700' },
  SIN_CONDUCTOR: { box: 'bg-muted', text: 'text-foreground', sub: 'text-muted-foreground' },
} as const

function weekEnd(weekStart: Date): Date {
  const d = new Date(weekStart)
  d.setUTCDate(d.getUTCDate() + 6)
  return d
}

export function CuotaSemaforo({ status }: { status: CuotaStatus }) {
  const t = TONE[status.estado]
  const hoy = isoWeekday(todayInBogota())
  const pagoDia = status.paymentWeekday
  const actual = status.semanas.find((s) => s.esActual)

  if (status.estado === 'SIN_CONDUCTOR') {
    return (
      <div className="bg-muted rounded-xl p-5 text-center text-sm text-muted-foreground">
        Este vehículo no tiene conductor asignado. No hay cuota activa.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Encabezado: en qué semana estamos + día de pago */}
      {actual && (
        <div className="rounded-xl border bg-background p-4">
          <p className="text-sm font-semibold">
            Semana {status.numeroSemanaActual} · {formatDate(actual.weekStart)} – {formatDate(weekEnd(actual.weekStart))}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Pagás los <span className="font-medium text-foreground">{status.diaPagoLabel}</span>
            {status.proximoPago && ` · próximo pago ${formatDate(status.proximoPago)}`}
          </p>
          <div className="flex gap-1.5 mt-3">
            {DIAS.map((d, i) => {
              const wd = i + 1
              const esHoy = wd === hoy
              const esPago = wd === pagoDia
              return (
                <div
                  key={i}
                  className={cn(
                    'flex-1 rounded-lg py-2 text-center text-xs font-semibold border',
                    esHoy && status.estado === 'AL_DIA' && 'bg-emerald-500 text-white border-emerald-500',
                    esHoy && status.estado === 'VENCE_HOY' && 'bg-amber-500 text-white border-amber-500',
                    esHoy && status.estado === 'EN_MORA' && 'bg-red-500 text-white border-red-500',
                    !esHoy && esPago && 'border-foreground/40 text-foreground',
                    !esHoy && !esPago && 'border-transparent text-muted-foreground',
                  )}
                >
                  {d}
                  {esPago && <span className="block text-[9px] font-normal leading-none mt-0.5">pago</span>}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Estado de la cuota */}
      <div className={cn('rounded-xl p-5', t.box)}>
        {status.estado === 'EN_MORA' ? (
          <>
            <p className={cn('text-xs font-medium uppercase tracking-wide flex items-center gap-1.5', t.sub)}>
              <AlertTriangle className="h-3.5 w-3.5" /> Cuota atrasada
            </p>
            <p className={cn('text-3xl font-bold mt-1', t.text)}>{formatCurrency(status.totalAdeudado)}</p>
            <p className={cn('text-sm mt-1', t.sub)}>
              {status.semanasAdeudadas} semana{status.semanasAdeudadas === 1 ? '' : 's'} sin pagar · {status.diasAtraso}{' '}
              día{status.diasAtraso === 1 ? '' : 's'} de atraso
            </p>
          </>
        ) : status.estado === 'VENCE_HOY' ? (
          <>
            <p className={cn('text-xs font-medium uppercase tracking-wide', t.sub)}>Tu cuota vence hoy</p>
            <p className={cn('text-3xl font-bold mt-1', t.text)}>{formatCurrency(status.cuotaBruta)}</p>
            <p className={cn('text-sm mt-1', t.sub)}>Pagá hoy para seguir al día</p>
          </>
        ) : (
          <>
            <p className={cn('text-xs font-medium uppercase tracking-wide flex items-center gap-1.5', t.sub)}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Vas al día
            </p>
            <p className={cn('text-3xl font-bold mt-1', t.text)}>{formatCurrency(status.cuotaBruta)}</p>
            <p className={cn('text-sm mt-1', t.sub)}>por semana</p>
          </>
        )}
        {status.descuentoPendienteTotal > 0 && (
          <p className={cn('text-xs mt-2', t.sub)}>
            Hay {formatCurrency(status.descuentoPendienteTotal)} en descuentos esperando la aprobación del dueño.
          </p>
        )}
      </div>

      {/* Historial semana por semana */}
      <div>
        <p className="text-sm font-semibold mb-2">Historial de cuotas</p>
        <HistorialCuotas semanas={status.semanas} modo="bruto" limite={10} />
      </div>
    </div>
  )
}
