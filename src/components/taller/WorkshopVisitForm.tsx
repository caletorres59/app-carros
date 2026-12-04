'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { TRANSACTION_CATEGORIES } from '@/types'
import { Loader2, X } from 'lucide-react'

const CATEGORIES = TRANSACTION_CATEGORIES.MAINTENANCE

interface Props {
  vehicles: { id: string; plate: string; alias: string }[]
  defaultVehicleId: string | null
  novedadId: string | null
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

export function WorkshopVisitForm({ vehicles, defaultVehicleId, novedadId }: Props) {
  const router = useRouter()
  const [form, setForm] = useState({
    vehicleId: defaultVehicleId ?? vehicles[0]?.id ?? '',
    date: today(),
    category: CATEGORIES[0],
    description: '',
    cost: '',
    odometerKm: '',
    vendorName: '',
    nextServiceKm: '',
    nextServiceDate: '',
  })
  const [invoice, setInvoice] = useState<File | null>(null)
  const [photos, setPhotos] = useState<File[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((prev) => ({ ...prev, [k]: v }))
  }

  function addPhotos(list: FileList | null) {
    if (!list) return
    setPhotos((prev) => [...prev, ...Array.from(list)].slice(0, 4))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.vehicleId) return setError('Elegí el carro')
    if (form.description.trim().length < 3) return setError('Contá qué se hizo')
    if (!Number(form.cost)) return setError('Poné el costo total')

    setLoading(true)
    try {
      let invoiceKey: string | null = null
      let photoKeys: string[] = []
      if (invoice || photos.length > 0) {
        const fd = new FormData()
        if (invoice) fd.append('invoice', invoice)
        photos.forEach((p) => fd.append('photos', p))
        const up = await fetch('/api/taller/upload', { method: 'POST', body: fd })
        if (!up.ok) {
          const b = await up.json().catch(() => ({}))
          throw new Error(b.error ?? 'No se pudieron subir los archivos')
        }
        const body = await up.json()
        invoiceKey = body.invoiceKey
        photoKeys = body.photoKeys ?? []
      }

      const res = await fetch('/api/taller/visitas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleId: form.vehicleId,
          date: form.date,
          category: form.category,
          description: form.description,
          cost: Number(form.cost),
          odometerKm: form.odometerKm ? Number(form.odometerKm) : undefined,
          vendorName: form.vendorName || undefined,
          nextServiceKm: form.nextServiceKm ? Number(form.nextServiceKm) : undefined,
          nextServiceDate: form.nextServiceDate || undefined,
          novedadId: novedadId || undefined,
          invoiceKey,
          photoKeys,
        }),
      })
      if (!res.ok) {
        const b = await res.json().catch(() => ({}))
        throw new Error(b.error ?? 'No se pudo guardar')
      }
      router.push(`/taller/carros/${vehicles.find((v) => v.id === form.vehicleId)?.plate ?? ''}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="vehicleId">Carro</Label>
        <select
          id="vehicleId"
          value={form.vehicleId}
          onChange={(e) => set('vehicleId', e.target.value)}
          className="w-full h-10 rounded-md border bg-background px-3 text-sm"
        >
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.plate} · {v.alias}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="date">Fecha</Label>
          <Input id="date" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="category">Categoría</Label>
          <select
            id="category"
            value={form.category}
            onChange={(e) => set('category', e.target.value)}
            className="w-full h-10 rounded-md border bg-background px-3 text-sm"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="description">Qué se hizo</Label>
        <Textarea
          id="description"
          rows={3}
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          placeholder="Cambio de correa de repartición, tensor y bomba de agua"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="cost">Costo total</Label>
          <Input
            id="cost"
            type="number"
            inputMode="numeric"
            value={form.cost}
            onChange={(e) => set('cost', e.target.value)}
            placeholder="450000"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="odometerKm">Kilometraje <span className="text-muted-foreground font-normal">(opc.)</span></Label>
          <Input
            id="odometerKm"
            type="number"
            inputMode="numeric"
            value={form.odometerKm}
            onChange={(e) => set('odometerKm', e.target.value)}
            placeholder="205000"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="vendorName">Taller / proveedor <span className="text-muted-foreground font-normal">(opc.)</span></Label>
        <Input id="vendorName" value={form.vendorName} onChange={(e) => set('vendorName', e.target.value)} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="nextServiceKm">Próximo servicio (km) <span className="text-muted-foreground font-normal">(opc.)</span></Label>
          <Input
            id="nextServiceKm"
            type="number"
            inputMode="numeric"
            value={form.nextServiceKm}
            onChange={(e) => set('nextServiceKm', e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="nextServiceDate">Próximo servicio (fecha) <span className="text-muted-foreground font-normal">(opc.)</span></Label>
          <Input
            id="nextServiceDate"
            type="date"
            value={form.nextServiceDate}
            onChange={(e) => set('nextServiceDate', e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="invoice">Factura <span className="text-muted-foreground font-normal">(foto o PDF, opc.)</span></Label>
        <Input
          id="invoice"
          type="file"
          accept="image/*,application/pdf"
          capture="environment"
          onChange={(e) => setInvoice(e.target.files?.[0] ?? null)}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="photos">Fotos del trabajo <span className="text-muted-foreground font-normal">(hasta 4, opc.)</span></Label>
        <Input id="photos" type="file" accept="image/*" capture="environment" multiple onChange={(e) => addPhotos(e.target.files)} />
        {photos.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {photos.map((p, i) => (
              <span key={i} className="inline-flex items-center gap-1 bg-muted rounded-full px-2 py-0.5 text-xs">
                {p.name.slice(0, 18)}
                <button type="button" onClick={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" className="w-full h-12 text-base" disabled={loading}>
        {loading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Guardando…</> : 'Guardar trabajo'}
      </Button>
    </form>
  )
}
