import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { ArrowDownCircle, FileText } from 'lucide-react'
import type { PaymentRow } from '@/lib/services/payments'

export function PaymentsTable({ rows }: { rows: PaymentRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <ArrowDownCircle className="h-10 w-10 mx-auto mb-3 opacity-20" />
        <p className="font-medium">Sin pagos registrados</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.id} className="flex items-center gap-3 bg-background rounded-xl p-4 shadow-sm">
          <div className="p-2 rounded-lg shrink-0 bg-emerald-100 text-emerald-800">
            <ArrowDownCircle className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-semibold">{r.plate}</span>
              <Badge variant="secondary" className="text-xs font-normal">
                {r.alias}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {r.conductor ?? 'Sin conductor'}
              {r.weekStart && ` · semana del ${formatDate(r.weekStart)}`}
              {r.falta > 0 && ` · falta ${formatCurrency(r.falta)}`}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="font-semibold text-sm text-emerald-700">+{formatCurrency(r.amount)}</p>
            <p className="text-xs text-muted-foreground">{formatDate(r.date)}</p>
            {r.receiptUrl && (
              <a
                href={r.receiptUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline mt-0.5"
              >
                <FileText className="h-3 w-3" /> comprobante
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
