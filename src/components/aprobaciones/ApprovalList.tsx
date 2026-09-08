'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import { FileText } from 'lucide-react'
import type { ApprovalRow } from '@/lib/services/approvals'

interface Props {
  filas: ApprovalRow[]
  puedeDecidir: boolean
}

export function ApprovalList({ filas, puedeDecidir }: Props) {
  const router = useRouter()
  const [openReject, setOpenReject] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState<string | null>(null)

  async function decidir(id: string, decision: 'approve' | 'reject', reason?: string) {
    setError('')
    setLoading(id + decision)
    const res = await fetch(`/api/transactions/${id}/approval`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, reason: reason || undefined }),
    })
    setLoading(null)
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return setError(body.error ?? 'No se pudo procesar')
    }
    setOpenReject(null)
    setMotivo('')
    router.refresh()
  }

  if (filas.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-10">No hay solicitudes pendientes.</p>
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-destructive">{error}</p>}
      {filas.map((f) => (
        <div key={f.id} className="bg-background rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold tracking-widest">{f.vehicle.plate}</span>
                <Badge variant="secondary" className="text-xs font-normal">
                  {f.vehicle.alias}
                </Badge>
              </div>
              <p className="text-sm mt-1">
                {f.category ?? (f.kind === 'MAINTENANCE' ? 'Mantenimiento' : 'Gasto')}
                {f.notes ? ` · ${f.notes}` : ''}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {f.conductor ?? 'Sin conductor'} · semana del {formatDate(f.weekStart)} · pedido por{' '}
                {f.solicitadoPor ?? '—'}
              </p>
            </div>
            <p className="text-lg font-bold text-red-700 shrink-0">−{formatCurrency(f.amount)}</p>
          </div>

          {f.facturaUrl ? (
            f.facturaEsImagen ? (
              <a href={f.facturaUrl} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={f.facturaUrl}
                  alt="Factura"
                  className="max-h-48 rounded-lg border object-contain bg-muted"
                />
              </a>
            ) : (
              <a
                href={f.facturaUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
              >
                <FileText className="h-4 w-4" /> Ver factura
              </a>
            )
          ) : (
            <p className="text-xs text-amber-700">Sin factura adjunta</p>
          )}

          {puedeDecidir && (
            <div className="space-y-2 border-t pt-3">
              {openReject === f.id ? (
                <>
                  <Textarea
                    rows={2}
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    placeholder="Motivo del rechazo (opcional)"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={loading !== null}
                      onClick={() => decidir(f.id, 'reject', motivo)}
                    >
                      {loading === f.id + 'reject' ? '…' : 'Confirmar rechazo'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setOpenReject(null)}>
                      Cancelar
                    </Button>
                  </div>
                </>
              ) : (
                <div className="flex gap-2">
                  <Button size="sm" disabled={loading !== null} onClick={() => decidir(f.id, 'approve')}>
                    {loading === f.id + 'approve' ? '…' : 'Aprobar'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setOpenReject(f.id)}>
                    Rechazar
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
