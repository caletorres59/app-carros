'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/utils'
import { CHARGE_STATUS_LABEL } from '@/domain/labels'
import { AdjustmentForm } from '@/components/charges/AdjustmentForm'
import { CheckCircle2, CircleDollarSign, Minus } from 'lucide-react'
import type { CarteraRow } from '@/lib/services/payments'

function tone(row: CarteraRow): string {
  if (row.falta === 0) return 'text-emerald-700'
  if (row.amountPaid > 0) return 'text-amber-700'
  return 'text-red-700'
}

export function CarteraTable({ filas, weekStart }: { filas: CarteraRow[]; weekStart: string }) {
  const [openAdj, setOpenAdj] = useState<string | null>(null)

  if (filas.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-8">Sin asignaciones vigentes</p>
  }

  return (
    <div className="space-y-2">
      {filas.map((f) => (
        <div key={f.vehicleId} className="bg-background rounded-xl p-3.5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold tracking-widest">{f.plate}</span>
                <Badge variant="secondary" className="text-xs font-normal">
                  {f.alias}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {f.conductor ?? 'Sin conductor'}
                {' · '}
                {f.status === 'SIN_CUOTA' ? 'sin cuota generada' : CHARGE_STATUS_LABEL[f.status]}
                {f.diasDeAtraso > 0 && ` · ${f.diasDeAtraso} días de atraso`}
              </p>
            </div>
            <div className="text-right shrink-0">
              {f.falta === 0 ? (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> al día
                </span>
              ) : (
                <>
                  <p className={`font-bold text-base ${tone(f)}`}>{formatCurrency(f.falta)}</p>
                  <p className="text-xs text-muted-foreground">
                    de {formatCurrency(f.amountDue)}
                    {f.amountPaid > 0 && ` · pagó ${formatCurrency(f.amountPaid)}`}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 mt-2">
            {f.falta > 0 && (
              <Link
                href={`/pagos/nuevo?vehicleId=${f.vehicleId}&weekStart=${weekStart}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
              >
                <CircleDollarSign className="h-3.5 w-3.5" /> Registrar pago
              </Link>
            )}
            {f.weeklyChargeId && (
              <button
                type="button"
                onClick={() => setOpenAdj(openAdj === f.weeklyChargeId ? null : f.weeklyChargeId)}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <Minus className="h-3.5 w-3.5" /> Ajustar
              </button>
            )}
          </div>

          {openAdj === f.weeklyChargeId && f.weeklyChargeId && (
            <AdjustmentForm weeklyChargeId={f.weeklyChargeId} onDone={() => setOpenAdj(null)} />
          )}
        </div>
      ))}
    </div>
  )
}
