'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const MOTIVOS = ['Día no trabajado', 'Festivo', 'En taller', 'Otro']

interface Props {
  weeklyChargeId: string
  onDone?: () => void
}

/** Mini-form para descontar de una cuota semanal (monto negativo). */
export function AdjustmentForm({ weeklyChargeId, onDone }: Props) {
  const router = useRouter()
  const [monto, setMonto] = useState('')
  const [motivo, setMotivo] = useState(MOTIVOS[0])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const n = Number(monto.replace(/\./g, ''))
    if (!n || n <= 0) return setError('Ingresá el monto a descontar')

    setLoading(true)
    const res = await fetch(`/api/charges/${weeklyChargeId}/adjustments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: -Math.abs(n), reason: motivo }),
    })
    setLoading(false)
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return setError(body.error ?? 'No se pudo registrar el ajuste')
    }
    setMonto('')
    router.refresh()
    onDone?.()
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2 pt-2">
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Descontar</label>
        <Input
          inputMode="numeric"
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
          placeholder="45000"
          className="h-8 w-28"
        />
      </div>
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Motivo</label>
        <select
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          className="h-8 rounded-md border border-input bg-transparent px-2 text-sm"
        >
          {MOTIVOS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" size="sm" variant="outline" className="h-8" disabled={loading}>
        {loading ? '…' : 'Aplicar'}
      </Button>
      {error && <p className="w-full text-xs text-destructive">{error}</p>}
    </form>
  )
}
