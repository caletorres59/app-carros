'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface Props {
  driverId: string
  defaultWeeklyRate?: number
  defaultVehicleId?: string
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

export function ContractForm({ driverId, defaultWeeklyRate, defaultVehicleId }: Props) {
  const router = useRouter()
  const [startDate, setStartDate] = useState(today())
  const [endDate, setEndDate] = useState('')
  const [weeklyRate, setWeeklyRate] = useState(defaultWeeklyRate ? String(defaultWeeklyRate) : '')
  const [depositAmount, setDepositAmount] = useState('')
  const [terms, setTerms] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const rate = Number(weeklyRate.replace(/\./g, ''))
    if (!rate || rate <= 0) return setError('Indicá la tarifa pactada')

    setLoading(true)
    try {
      let documentKey: string | null = null
      if (file) {
        const fd = new FormData()
        fd.append('files', file)
        const up = await fetch('/api/contratos/upload', { method: 'POST', body: fd })
        const upBody = await up.json()
        if (!up.ok) throw new Error(upBody.error ?? 'No se pudo subir el contrato')
        documentKey = upBody.documentKey
      }

      const res = await fetch('/api/contratos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          driverId,
          vehicleId: defaultVehicleId || null,
          startDate,
          endDate: endDate || null,
          weeklyRate: rate,
          depositAmount: depositAmount ? Number(depositAmount.replace(/\./g, '')) : null,
          terms: terms || null,
          documentKey,
        }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'No se pudo guardar el contrato')
      router.push(`/drivers/${driverId}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="start">Inicio</Label>
          <Input id="start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="end">Fin (opcional)</Label>
          <Input id="end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="rate">Tarifa semanal pactada</Label>
          <Input id="rate" inputMode="numeric" value={weeklyRate} onChange={(e) => setWeeklyRate(e.target.value)} placeholder="270000" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="deposit">Depósito (opcional)</Label>
          <Input id="deposit" inputMode="numeric" value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} placeholder="0" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="terms">Notas / cláusulas (opcional)</Label>
        <Textarea id="terms" value={terms} onChange={(e) => setTerms(e.target.value)} rows={3} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pdf">Contrato firmado (PDF o foto)</Label>
        <Input id="pdf" type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? 'Guardando…' : 'Guardar contrato'}
      </Button>
    </form>
  )
}
