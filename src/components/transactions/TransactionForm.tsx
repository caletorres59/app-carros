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
import { TRANSACTION_CATEGORIES } from '@/types'
import { ArrowDownCircle, ArrowUpCircle, Wrench, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Vehicle {
  id: string
  plate: string
  alias: string
}

const KIND_OPTIONS = [
  { value: 'PAYMENT', label: 'Pago', icon: ArrowDownCircle, color: 'text-emerald-600 bg-emerald-50' },
  { value: 'EXPENSE', label: 'Gasto', icon: ArrowUpCircle, color: 'text-red-600 bg-red-50' },
  { value: 'MAINTENANCE', label: 'Mantenimiento', icon: Wrench, color: 'text-blue-600 bg-blue-50' },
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
    vehicleId: defaultVehicleId ?? '',
    date: today,
    kind: 'PAYMENT',
    category: '',
    amount: '',
    pendingAmount: '',
    km: '',
    notes: '',
    vendorName: '',
    nextServiceKm: '',
    nextServiceDate: '',
    deductFromCuota: false,
  })
  const [invoice, setInvoice] = useState<File | null>(null)

  useEffect(() => {
    fetch('/api/vehicles')
      .then((r) => (r.ok ? r.json() : []))
      .then(setVehicles)
      .catch(() => setError('No se pudieron cargar los vehículos'))
  }, [])

  function set(field: string, value: string) {
    setForm((prev) => ({
      ...prev,
      [field]: value,
      ...(field === 'kind' ? { category: '', deductFromCuota: value === 'EXPENSE' } : {}),
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!form.vehicleId) return setError('Selecciona un vehículo')
    if (!form.amount || Number(form.amount) <= 0) return setError('Ingresa un monto válido')

    setLoading(true)
    try {
      let invoiceKey: string | null = null
      if (invoice && form.kind !== 'PAYMENT') {
        const fd = new FormData()
        fd.append('files', invoice)
        const up = await fetch('/api/facturas/upload', { method: 'POST', body: fd })
        const upBody = await up.json()
        if (!up.ok) throw new Error(upBody.error ?? 'No se pudo subir la factura')
        invoiceKey = upBody.invoiceKey
      }

      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleId: form.vehicleId,
          date: form.date,
          kind: form.kind,
          category: form.category || null,
          amount: Number(form.amount.replace(/\./g, '')),
          pendingAmount: Number((form.pendingAmount || '0').replace(/\./g, '')),
          km: form.km ? Number(form.km) : undefined,
          notes: form.notes || null,
          deductFromCuota: form.kind !== 'PAYMENT' ? form.deductFromCuota : undefined,
          invoiceKey,
          vendorName: form.kind === 'MAINTENANCE' && form.vendorName ? form.vendorName : undefined,
          nextServiceKm: form.kind === 'MAINTENANCE' && form.nextServiceKm ? Number(form.nextServiceKm) : undefined,
          nextServiceDate: form.kind === 'MAINTENANCE' && form.nextServiceDate ? form.nextServiceDate : undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? 'Error al guardar')
      router.push('/transactions')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
      setLoading(false)
    }
  }

  const categories = TRANSACTION_CATEGORIES[form.kind] ?? []

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-1.5">
        <Label>Tipo</Label>
        <div className="grid grid-cols-3 gap-2">
          {KIND_OPTIONS.map(({ value, label, icon: Icon, color }) => (
            <button
              key={value}
              type="button"
              onClick={() => set('kind', value)}
              className={cn(
                'flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border-2 text-xs font-medium transition-all',
                form.kind === value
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

      <div className="space-y-1.5">
        <Label>Vehículo</Label>
        <Select value={form.vehicleId} onValueChange={(v) => set('vehicleId', v)}>
          <SelectTrigger>
            <SelectValue placeholder="Selecciona el carro" />
          </SelectTrigger>
          <SelectContent>
            {vehicles.map((v) => (
              <SelectItem key={v.id} value={v.id}>
                {v.plate} — {v.alias}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="date">Fecha</Label>
          <Input id="date" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="amount">{form.kind === 'PAYMENT' ? 'Monto recibido' : 'Monto pagado'}</Label>
          <Input
            id="amount"
            type="number"
            inputMode="numeric"
            placeholder="270000"
            value={form.amount}
            onChange={(e) => set('amount', e.target.value)}
            required
          />
        </div>
      </div>

      {categories.length > 0 && (
        <div className="space-y-1.5">
          <Label>Concepto</Label>
          <Select value={form.category} onValueChange={(v) => set('category', v)}>
            <SelectTrigger>
              <SelectValue placeholder="Selecciona el concepto" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {(form.kind === 'EXPENSE' || form.kind === 'MAINTENANCE') && (
        <label className="flex items-start gap-2.5 rounded-xl border p-3 text-sm cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-input"
            checked={form.deductFromCuota}
            onChange={(e) => setForm((prev) => ({ ...prev, deductFromCuota: e.target.checked }))}
          />
          <span>
            <span className="font-medium">Descontar de la cuota de esta semana</span>
            <br />
            <span className="text-muted-foreground text-xs">
              El ingreso de la cuota se registra completo; este gasto se resta de lo que le falta pagar al conductor esa semana.
            </span>
          </span>
        </label>
      )}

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
            onChange={(e) => set('pendingAmount', e.target.value)}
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
            onChange={(e) => set('km', e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">
          Observación <span className="text-muted-foreground font-normal">(opcional)</span>
        </Label>
        <Textarea
          id="notes"
          placeholder="Ej: Descuento 1 día por taller"
          value={form.notes}
          onChange={(e) => set('notes', e.target.value)}
          rows={2}
        />
      </div>

      {form.kind !== 'PAYMENT' && (
        <div className="space-y-1.5">
          <Label htmlFor="invoice">
            Factura <span className="text-muted-foreground font-normal">(opcional — foto o PDF)</span>
          </Label>
          <Input
            id="invoice"
            type="file"
            accept="image/*,application/pdf"
            capture="environment"
            onChange={(e) => setInvoice(e.target.files?.[0] ?? null)}
          />
        </div>
      )}

      {form.kind === 'MAINTENANCE' && (
        <div className="space-y-3 rounded-xl border p-3">
          <div className="space-y-1.5">
            <Label htmlFor="vendorName">
              Taller / proveedor <span className="text-muted-foreground font-normal">(opcional)</span>
            </Label>
            <Input
              id="vendorName"
              placeholder="Ej: Ivan Torres"
              value={form.vendorName}
              onChange={(e) => set('vendorName', e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="nextServiceKm">
                Próximo servicio (km) <span className="text-muted-foreground font-normal">(opc.)</span>
              </Label>
              <Input
                id="nextServiceKm"
                type="number"
                inputMode="numeric"
                placeholder="210000"
                value={form.nextServiceKm}
                onChange={(e) => set('nextServiceKm', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nextServiceDate">
                Próximo servicio (fecha) <span className="text-muted-foreground font-normal">(opc.)</span>
              </Label>
              <Input
                id="nextServiceDate"
                type="date"
                value={form.nextServiceDate}
                onChange={(e) => set('nextServiceDate', e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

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
