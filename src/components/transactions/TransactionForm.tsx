'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { TRANSACTION_SUBTYPES } from '@/types'
import { ArrowDownCircle, ArrowUpCircle, Wrench, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Vehicle {
  id: string
  plate: string
  alias: string
}

const TYPE_OPTIONS = [
  { value: 'INCOME',      label: 'Ingreso',      icon: ArrowDownCircle, color: 'text-emerald-600 bg-emerald-50' },
  { value: 'EXPENSE',     label: 'Gasto',         icon: ArrowUpCircle,   color: 'text-red-600 bg-red-50' },
  { value: 'MAINTENANCE', label: 'Mantenimiento', icon: Wrench,          color: 'text-blue-600 bg-blue-50' },
]

interface Props {
  defaultVehicleId?: string
}

export function TransactionForm({ defaultVehicleId }: Props) {
  const router = useRouter()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const today = new Date().toISOString().split('T')[0]

  const [form, setForm] = useState({
    vehicleId:    defaultVehicleId ?? '',
    date:         today,
    type:         'INCOME',
    subtype:      '',
    amount:       '',
    pendingAmount: '',
    km:           '',
    notes:        '',
  })

  useEffect(() => {
    fetch('/api/vehicles')
      .then(r => r.json())
      .then(setVehicles)
  }, [])

  function set(field: string, value: string) {
    setForm(prev => ({ ...prev, [field]: value, ...(field === 'type' ? { subtype: '' } : {}) }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!form.vehicleId) return setError('Selecciona un vehículo')
    if (!form.amount || Number(form.amount) <= 0) return setError('Ingresa un monto válido')

    setLoading(true)
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        amount:        Number(form.amount.replace(/\./g, '')),
        pendingAmount: Number((form.pendingAmount || '0').replace(/\./g, '')),
        km:            form.km ? Number(form.km) : undefined,
      }),
    })
    setLoading(false)

    if (!res.ok) {
      const data = await res.json()
      return setError(data.error ?? 'Error al guardar')
    }

    router.push('/transactions')
    router.refresh()
  }

  const subtypes = TRANSACTION_SUBTYPES[form.type as keyof typeof TRANSACTION_SUBTYPES] ?? []

  return (
    <form onSubmit={handleSubmit} className="space-y-5">

      {/* Tipo */}
      <div className="space-y-1.5">
        <Label>Tipo</Label>
        <div className="grid grid-cols-3 gap-2">
          {TYPE_OPTIONS.map(({ value, label, icon: Icon, color }) => (
            <button
              key={value}
              type="button"
              onClick={() => set('type', value)}
              className={cn(
                'flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border-2 text-xs font-medium transition-all',
                form.type === value
                  ? `border-current ${color}`
                  : 'border-border text-muted-foreground hover:border-muted-foreground'
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Vehículo */}
      <div className="space-y-1.5">
        <Label>Vehículo</Label>
        <Select value={form.vehicleId} onValueChange={v => set('vehicleId', v)}>
          <SelectTrigger>
            <SelectValue placeholder="Selecciona el carro" />
          </SelectTrigger>
          <SelectContent>
            {vehicles.map(v => (
              <SelectItem key={v.id} value={v.id}>
                {v.plate} — {v.alias}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Fecha y Monto en la misma fila */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="date">Fecha</Label>
          <Input
            id="date"
            type="date"
            value={form.date}
            onChange={e => set('date', e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="amount">
            {form.type === 'INCOME' ? 'Monto recibido' : 'Monto pagado'}
          </Label>
          <Input
            id="amount"
            type="number"
            inputMode="numeric"
            placeholder="270000"
            value={form.amount}
            onChange={e => set('amount', e.target.value)}
            required
          />
        </div>
      </div>

      {/* Subtipo */}
      {subtypes.length > 0 && (
        <div className="space-y-1.5">
          <Label>Concepto</Label>
          <Select value={form.subtype} onValueChange={v => set('subtype', v)}>
            <SelectTrigger>
              <SelectValue placeholder="Selecciona el concepto" />
            </SelectTrigger>
            <SelectContent>
              {subtypes.map(s => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Pendiente y KM (opcionales) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="pendingAmount">
            Pendiente <span className="text-muted-foreground font-normal">(opcional)</span>
          </Label>
          <Input
            id="pendingAmount"
            type="number"
            inputMode="numeric"
            placeholder="0"
            value={form.pendingAmount}
            onChange={e => set('pendingAmount', e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="km">
            Kilometraje <span className="text-muted-foreground font-normal">(opcional)</span>
          </Label>
          <Input
            id="km"
            type="number"
            inputMode="numeric"
            placeholder="197530"
            value={form.km}
            onChange={e => set('km', e.target.value)}
          />
        </div>
      </div>

      {/* Observación */}
      <div className="space-y-1.5">
        <Label htmlFor="notes">
          Observación <span className="text-muted-foreground font-normal">(opcional)</span>
        </Label>
        <Textarea
          id="notes"
          placeholder="Ej: Descuento 1 día por taller"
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
          'Guardar transacción'
        )}
      </Button>
    </form>
  )
}
