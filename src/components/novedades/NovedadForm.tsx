'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { NOVEDAD_CATEGORY_LABEL } from '@/domain/labels'
import { X } from 'lucide-react'

const CATEGORIES = Object.entries(NOVEDAD_CATEGORY_LABEL) as [keyof typeof NOVEDAD_CATEGORY_LABEL, string][]

interface Props {
  vehicles: { id: string; plate: string; alias: string }[]
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

export function NovedadForm({ vehicles }: Props) {
  const router = useRouter()
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? '')
  const [category, setCategory] = useState<string>('MECANICO')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [occurredAt, setOccurredAt] = useState(today())
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function addFiles(list: FileList | null) {
    if (!list) return
    setFiles((prev) => [...prev, ...Array.from(list)].slice(0, 4))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!vehicleId) return setError('Elegí el vehículo')
    if (description.trim().length < 5) return setError('Contá qué pasó')
    if (files.length === 0) return setError('Agregá al menos una foto de la novedad')

    setLoading(true)
    try {
      let photoKeys: string[] = []
      if (files.length > 0) {
        const fd = new FormData()
        files.forEach((f) => fd.append('files', f))
        const up = await fetch('/api/novedades/upload', { method: 'POST', body: fd })
        const upBody = await up.json()
        if (!up.ok) throw new Error(upBody.error ?? 'No se pudieron subir las fotos')
        photoKeys = upBody.photoKeys
      }

      const res = await fetch('/api/novedades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vehicleId, category, description, location: location || null, occurredAt, photoKeys }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'No se pudo guardar la novedad')
      router.push('/portal')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {vehicles.length > 1 && (
        <div className="space-y-1.5">
          <Label htmlFor="vehicle">Vehículo</Label>
          <select
            id="vehicle"
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.plate} · {v.alias}</option>
            ))}
          </select>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="category">Tipo de novedad</Label>
        <select
          id="category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
        >
          {CATEGORIES.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="description">¿Qué pasó?</Label>
        <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} placeholder="Contá con detalle lo que pasó" required />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="occurredAt">Fecha</Label>
          <Input id="occurredAt" type="date" value={occurredAt} max={today()} onChange={(e) => setOccurredAt(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="location">Lugar (opcional)</Label>
          <Input id="location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Dónde" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="photos">Fotos (1 a 4) · obligatorio</Label>
        <Input id="photos" type="file" accept="image/*" multiple capture="environment" onChange={(e) => addFiles(e.target.files)} disabled={files.length >= 4} />
        {files.length === 0 && (
          <p className="text-xs text-muted-foreground">Agregá al menos una foto de la novedad.</p>
        )}
        {files.length > 0 && (
          <ul className="text-xs text-muted-foreground space-y-1 pt-1">
            {files.map((f, i) => (
              <li key={i} className="flex items-center justify-between gap-2">
                <span className="truncate">{f.name}</span>
                <button type="button" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="shrink-0">
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? 'Enviando…' : 'Enviar novedad'}
      </Button>
    </form>
  )
}
