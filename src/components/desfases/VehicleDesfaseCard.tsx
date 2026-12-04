import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { CHARGE_STATUS_LABEL, TX_KIND_LABEL } from '@/domain/labels'
import { Scale, CheckCircle2, AlertCircle, CalendarX } from 'lucide-react'
import type { VehicleDesfase } from '@/lib/services/desfases'

interface Props {
  desfase: VehicleDesfase
}

export function VehicleDesfaseCard({ desfase }: Props) {
  const { saldo, semanas, sinRegistro, porConfirmar, desde } = desfase
  const alDia = saldo === 0 && sinRegistro.length === 0 && porConfirmar.length === 0

  if (alDia) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground bg-background rounded-xl px-4 py-3 shadow-sm">
        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
        <span>Sin desfase · el carro está al día</span>
      </div>
    )
  }

  return (
    <div className="bg-background rounded-xl p-4 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
          <Scale className="h-4 w-4" /> Desfase / cartera
        </h2>
        <div className="text-right">
          <p className={cn('text-xl font-bold leading-none', saldo > 0 ? 'text-red-700' : 'text-emerald-700')}>
            {formatCurrency(saldo)}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {semanas.length} semana{semanas.length === 1 ? '' : 's'} sin saldar
            {desde ? ` · desde ${formatDate(desde)}` : ''}
          </p>
        </div>
      </div>

      {semanas.length > 0 && (
        <div className="space-y-1.5">
          {semanas.map((w) => (
            <div key={w.weekStart.toISOString()} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Semana del {formatDate(w.weekStart)}
                <span className="ml-2 text-xs">
                  ({CHARGE_STATUS_LABEL[w.status]}: {formatCurrency(w.amountPaid)} de {formatCurrency(w.amountDue)})
                </span>
              </span>
              <span className="font-semibold text-red-700 shrink-0">{formatCurrency(w.falta)}</span>
            </div>
          ))}
        </div>
      )}

      {porConfirmar.length > 0 && (
        <div className="border-t pt-3 space-y-1.5">
          <p className="text-xs font-medium text-amber-800 flex items-center gap-1">
            <AlertCircle className="h-3.5 w-3.5" /> {porConfirmar.length} movimiento{porConfirmar.length === 1 ? '' : 's'} por confirmar
          </p>
          {porConfirmar.map((t) => (
            <div key={t.id} className="text-xs text-muted-foreground flex items-start justify-between gap-3">
              <span className="min-w-0">
                <span className="font-medium">{formatDate(t.date)}</span> · {TX_KIND_LABEL[t.kind]}
                {t.notes ? ` — ${t.notes.replace(/^\[WhatsApp\]\s*/, '')}` : ''}
              </span>
              <span className="shrink-0">{formatCurrency(t.amount)}</span>
            </div>
          ))}
        </div>
      )}

      {sinRegistro.length > 0 && (
        <div className="border-t pt-3">
          <p className="text-xs text-muted-foreground flex items-start gap-1.5">
            <CalendarX className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>
              {sinRegistro.length} semana{sinRegistro.length === 1 ? '' : 's'} sin ninguna cuota registrada
              {' '}({formatDate(sinRegistro[0])} … {formatDate(sinRegistro[sinRegistro.length - 1])}).
              {' '}Incluye huecos del histórico donde no hay datos.
            </span>
          </p>
        </div>
      )}
    </div>
  )
}
