'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, cn } from '@/lib/utils'
import { AdjustmentForm } from '@/components/charges/AdjustmentForm'
import { HistorialCuotas } from '@/components/pagos/HistorialCuotas'
import { CheckCircle2, CircleDollarSign, Minus, Clock } from 'lucide-react'
import type { CarteraRow } from '@/lib/services/payments'
import type { CuotaStatus } from '@/lib/services/cuota-status'

const ESTADO_TONE: Record<CuotaStatus['estado'], string> = {
  AL_DIA: 'bg-emerald-500',
  VENCE_HOY: 'bg-amber-500',
  EN_MORA: 'bg-red-500',
  SIN_CONDUCTOR: 'bg-muted-foreground',
}
const ESTADO_LABEL: Record<CuotaStatus['estado'], string> = {
  AL_DIA: 'al día',
  VENCE_HOY: 'vence hoy',
  EN_MORA: 'en mora',
  SIN_CONDUCTOR: 'sin conductor · no recibe',
}

function tone(row: CarteraRow): string {
  if (row.falta === 0) return 'text-emerald-700'
  if (row.amountPaid > 0) return 'text-amber-700'
  return 'text-red-700'
}

export function CarteraTable({
  filas,
  weekStart,
  cuotas = [],
}: {
  filas: CarteraRow[]
  weekStart: string
  cuotas?: CuotaStatus[]
}) {
  const [openAdj, setOpenAdj] = useState<string | null>(null)
  const [openSem, setOpenSem] = useState<string | null>(null)
  const cuotaByVehicle = new Map(cuotas.map((c) => [c.vehicleId, c]))
  const filaIds = new Set(filas.map((f) => f.vehicleId))
  const sinConductor = cuotas.filter((c) => !filaIds.has(c.vehicleId))

  if (filas.length === 0 && sinConductor.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-8">Sin asignaciones vigentes</p>
  }

  return (
    <div className="space-y-2">
      {filas.map((f) => {
        const cuota = cuotaByVehicle.get(f.vehicleId)
        const estado = cuota?.estado ?? (f.falta > 0 ? 'EN_MORA' : 'AL_DIA')
        return (
          <div key={f.vehicleId} className="bg-background rounded-xl p-3.5 shadow-sm">
            <div className="flex items-center gap-3">
              <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', ESTADO_TONE[estado])} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold tracking-widest">{f.plate}</span>
                  <Badge variant="secondary" className="text-xs font-normal">
                    {f.alias}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {f.conductor ?? 'Sin conductor'} · {ESTADO_LABEL[estado]}
                  {cuota?.diaPagoLabel && ` · paga los ${cuota.diaPagoLabel}`}
                </p>
              </div>
              <div className="text-right shrink-0">
                {cuota && cuota.totalAdeudadoNeto > 0 ? (
                  <>
                    <p className="font-bold text-base text-red-700">{formatCurrency(cuota.totalAdeudadoNeto)}</p>
                    <p className="text-xs text-muted-foreground">
                      {cuota.semanasAdeudadas} sem · {cuota.diasAtraso} d
                    </p>
                  </>
                ) : f.falta === 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> al día
                  </span>
                ) : (
                  <>
                    <p className={`font-bold text-base ${tone(f)}`}>{formatCurrency(f.falta)}</p>
                    <p className="text-xs text-muted-foreground">de {formatCurrency(f.amountDue)}</p>
                  </>
                )}
              </div>
            </div>

            {cuota && cuota.descuentoPendienteTotal > 0 && (
              <Link
                href="/aprobaciones"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
              >
                <Clock className="h-3.5 w-3.5" /> {formatCurrency(cuota.descuentoPendienteTotal)} en descuentos por aprobar
              </Link>
            )}

            <div className="flex items-center gap-3 mt-2">
              {f.falta > 0 && (
                <Link
                  href={`/pagos/nuevo?vehicleId=${f.vehicleId}&weekStart=${weekStart}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                >
                  <CircleDollarSign className="h-3.5 w-3.5" /> Registrar pago
                </Link>
              )}
              {cuota && cuota.semanas.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOpenSem(openSem === f.vehicleId ? null : f.vehicleId)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  {openSem === f.vehicleId ? 'Ocultar' : 'Ver'} semanas
                </button>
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

            {openSem === f.vehicleId && cuota && (
              <div className="mt-2 border-t pt-2">
                <HistorialCuotas semanas={cuota.semanas} modo="neto" limite={8} />
              </div>
            )}

            {openAdj === f.weeklyChargeId && f.weeklyChargeId && (
              <AdjustmentForm weeklyChargeId={f.weeklyChargeId} onDone={() => setOpenAdj(null)} />
            )}
          </div>
        )
      })}

      {sinConductor.map((c) => (
        <div key={c.vehicleId} className="bg-background/60 rounded-xl p-3.5 shadow-sm flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full shrink-0 bg-muted-foreground" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-semibold tracking-widest">{c.plate}</span>
              <Badge variant="secondary" className="text-xs font-normal">
                {c.alias}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">sin conductor · no recibe</p>
          </div>
        </div>
      ))}
    </div>
  )
}
