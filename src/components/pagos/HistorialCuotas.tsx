import { formatCurrency, formatDate, cn } from '@/lib/utils'
import type { SemanaCuota, SemanaEstado } from '@/lib/services/cuota-status'

// Historial semana por semana de la cuota. Compartido por el portal del conductor
// (modo bruto: lo que paga el conductor) y /pagos + ficha del vehículo (modo neto:
// lo que le llega a Cale).

const ESTADO: Record<SemanaEstado, { label: string; badge: string; saldo: string }> = {
  PAGADA: { label: 'Pagada', badge: 'bg-emerald-100 text-emerald-800', saldo: 'text-emerald-700' },
  PARCIAL: { label: 'Abono parcial', badge: 'bg-amber-100 text-amber-800', saldo: 'text-amber-700' },
  PENDIENTE: { label: 'Debe', badge: 'bg-red-100 text-red-800', saldo: 'text-red-700' },
  EN_CURSO: { label: 'En curso', badge: 'bg-blue-100 text-blue-800', saldo: 'text-blue-700' },
}

interface Props {
  semanas: SemanaCuota[]
  modo: 'bruto' | 'neto'
  /** Cuántas semanas mostrar (de la más reciente hacia atrás). Default: todas. */
  limite?: number
}

export function HistorialCuotas({ semanas, modo, limite }: Props) {
  const orden = [...semanas].reverse()
  const visibles = limite ? orden.slice(0, limite) : orden
  const ocultas = orden.length - visibles.length

  if (visibles.length === 0) {
    return <p className="text-sm text-muted-foreground py-4 text-center">Todavía no hay semanas registradas.</p>
  }

  return (
    <div className="space-y-2">
      {visibles.map((s) => {
        const cuota = modo === 'bruto' ? s.cuotaBaseBruta : s.cuotaBaseNeta
        const pagado = modo === 'bruto' ? s.pagadoBruto : s.pagadoNeto
        const saldo = modo === 'bruto' ? s.saldoBruto : s.saldoNeto
        const e = ESTADO[s.estadoSemana]
        return (
          <div key={+s.weekStart} className="rounded-lg border bg-background p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">
                Semana {s.numero} · {formatDate(s.weekStart)}
                {s.esActual && <span className="ml-1.5 text-xs text-blue-700">(actual)</span>}
              </span>
              <span className={cn('text-xs font-medium rounded-full px-2 py-0.5', e.badge)}>{e.label}</span>
            </div>

            <dl className="mt-2 space-y-0.5 text-xs text-muted-foreground">
              <div className="flex justify-between">
                <dt>Cuota</dt>
                <dd className="text-foreground">{formatCurrency(cuota)}</dd>
              </div>
              {s.descuentos.map((d, i) => (
                <div key={i} className="flex justify-between">
                  <dt>− {d.concepto}</dt>
                  <dd className="text-emerald-700">−{formatCurrency(d.monto)}</dd>
                </div>
              ))}
              {s.descuentoPendiente > 0 && (
                <div className="flex justify-between text-amber-700">
                  <dt>− en trámite (esperando aprobación)</dt>
                  <dd>−{formatCurrency(s.descuentoPendiente)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>Pagado</dt>
                <dd className="text-foreground">{formatCurrency(pagado)}</dd>
              </div>
            </dl>

            <div className="mt-1.5 flex items-center justify-between border-t pt-1.5">
              <span className="text-xs font-medium">Saldo</span>
              <span className={cn('text-sm font-semibold', saldo > 0 ? e.saldo : 'text-emerald-700')}>
                {saldo > 0 ? formatCurrency(saldo) : 'Al día'}
                {saldo > 0 && s.diasAtraso > 0 && (
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    · {s.diasAtraso} d de atraso
                  </span>
                )}
              </span>
            </div>
          </div>
        )
      })}
      {ocultas > 0 && (
        <p className="text-xs text-muted-foreground text-center">y {ocultas} semana{ocultas === 1 ? '' : 's'} más atrás</p>
      )}
    </div>
  )
}
