import Link from 'next/link'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import type { DesfaseRow } from '@/lib/services/desfases'

interface Props {
  filas: DesfaseRow[]
}

export function DesfaseTable({ filas }: Props) {
  return (
    <div className="space-y-2">
      {filas.map((f) => {
        const debe = f.saldo > 0
        return (
          <Link
            key={f.vehicleId}
            href={`/vehicles/${f.plate}`}
            className="flex items-center gap-3 bg-background rounded-xl p-3.5 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold tracking-widest">{f.plate}</span>
                <Badge variant="secondary" className="text-xs font-normal">{f.alias}</Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {f.conductor ?? 'Sin conductor'}
                {f.semanasConDeuda > 0 && ` · ${f.semanasConDeuda} semana${f.semanasConDeuda === 1 ? '' : 's'} con deuda`}
              </p>
              {(f.pendientesPorConfirmar > 0 || f.semanasSinRegistro > 0) && (
                <p className="text-xs text-amber-700 mt-1 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3 shrink-0" />
                  {[
                    f.pendientesPorConfirmar > 0 && `${f.pendientesPorConfirmar} por confirmar`,
                    f.semanasSinRegistro > 0 && `${f.semanasSinRegistro} semana${f.semanasSinRegistro === 1 ? '' : 's'} sin registro`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              {debe ? (
                <>
                  <p className="font-bold text-base text-red-700">{formatCurrency(f.saldo)}</p>
                  <p className="text-xs text-muted-foreground">
                    {f.ultimaCuota ? `últ. ${formatDate(f.ultimaCuota)}` : '—'}
                  </p>
                </>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> al día
                </span>
              )}
            </div>
          </Link>
        )
      })}
      {filas.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">Sin vehículos</p>
      )}
    </div>
  )
}
