'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Loader2 } from 'lucide-react'

interface Props {
  vehicle: {
    id: string
    plate: string
    alias: string
    status: string
    currentKm: number | null
    soatExpiry: Date | null
    tecnoExpiry: Date | null
    notes: string | null
  }
}

function toDateInput(d: Date | null): string {
  if (!d) return ''
  return new Date(d).toISOString().split('T')[0]
}

export function VehicleEditForm({ vehicle }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')

  const [form, setForm] = useState({
    status:      vehicle.status,
    currentKm:   vehicle.currentKm?.toString() ?? '',
    soatExpiry:  toDateInput(vehicle.soatExpiry),
    tecnoExpiry: toDateInput(vehicle.tecnoExpiry),
    notes:       vehicle.notes ?? '',
  })

  function set(field: string, value: string) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const res = await fetch(`/api/vehicles/${vehicle.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })

    setLoading(false)

    if (!res.ok) {
      const data = await res.json()
      return setError(data.error ?? 'Error al guardar')
    }

    router.push(`/vehicles/${vehicle.plate}`)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">

      {/* Estado */}
      <div className="space-y-1.5">
        <Label>Estado</Label>
        <Select value={form.status} onValueChange={v => set('status', v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ACTIVE">Activo</SelectItem>
            <SelectItem value="WORKSHOP">En taller</SelectItem>
            <SelectItem value="INACTIVE">Inactivo</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Kilometraje */}
      <div className="space-y-1.5">
        <Label htmlFor="km">Kilometraje actual</Label>
        <Input
          id="km"
          type="number"
          inputMode="numeric"
          placeholder="197530"
          value={form.currentKm}
          onChange={e => set('currentKm', e.target.value)}
        />
      </div>

      {/* Fechas de documentos */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="soat">Vencimiento SOAT</Label>
          <Input
            id="soat"
            type="date"
            value={form.soatExpiry}
            onChange={e => set('soatExpiry', e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tecno">Vencimiento Tecno</Label>
          <Input
            id="tecno"
            type="date"
            value={form.tecnoExpiry}
            onChange={e => set('tecnoExpiry', e.target.value)}
          />
        </div>
      </div>

      {/* Observaciones */}
      <div className="space-y-1.5">
        <Label htmlFor="notes">
          Observaciones <span className="text-muted-foreground font-normal">(opcional)</span>
        </Label>
        <Textarea
          id="notes"
          placeholder="Ej: Pendiente cambio de aceite"
          value={form.notes}
          onChange={e => set('notes', e.target.value)}
          rows={2}
        />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" className="w-full h-12 text-base" disabled={loading}>
        {loading ? (
          <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Guardando...</>
        ) : (
          'Guardar cambios'
        )}
      </Button>
    </form>
  )
}
