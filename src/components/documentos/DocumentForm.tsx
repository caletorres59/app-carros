'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatCurrency, formatDate } from '@/lib/utils'
import { DOC_KIND_LABEL } from '@/domain/labels'

const KINDS = Object.entries(DOC_KIND_LABEL).filter(
  ([k]) => k !== 'NOVEDAD_PHOTO',
) as [keyof typeof DOC_KIND_LABEL, string][]

interface Vehicle {
  id: string
  plate: string
  alias: string
  status: string
}
interface Driver {
  id: string
  name: string
}
interface UnbilledTx {
  id: string
  date: string
  category: string | null
  kind: string
  amount: number
}

interface Props {
  defaultVehicleId?: string
  linkTx?: string
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

export function DocumentForm({ defaultVehicleId, linkTx }: Props) {
  const router = useRouter()
  const selectClass = 'w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm'

  const [file, setFile] = useState<File | null>(null)
  const [kind, setKind] = useState<string>(linkTx ? 'VENDOR_INVOICE' : 'OTHER')
  const [title, setTitle] = useState('')
  const [vehicleId, setVehicleId] = useState(defaultVehicleId ?? '')
  const [driverId, setDriverId] = useState('')
  const [vendorName, setVendorName] = useState('')
  const [amount, setAmount] = useState('')
  const [issueDate, setIssueDate] = useState(today())
  const [checked, setChecked] = useState<string[]>(linkTx ? [linkTx] : [])

  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [unbilled, setUnbilled] = useState<UnbilledTx[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch('/api/vehicles')
      .then((r) => (r.ok ? r.json() : []))
      .then((l: Vehicle[]) => setVehicles(l))
      .catch(() => {})
    fetch('/api/drivers')
      .then((r) => (r.ok ? r.json() : []))
      .then(setDrivers)
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (kind !== 'VENDOR_INVOICE' || !vehicleId) return
    const ctrl = new AbortController()
    fetch(`/api/transactions?vehicleId=${vehicleId}&sinFactura=1`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then(setUnbilled)
      .catch(() => {})
    return () => ctrl.abort()
  }, [kind, vehicleId])

  const shownUnbilled = kind === 'VENDOR_INVOICE' && vehicleId ? unbilled : []

  function toggle(id: string) {
    setChecked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!file) return setError('Elegí un archivo')
    if (!title.trim()) return setError('Ponele un título')

    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('files', file)
      const up = await fetch('/api/documentos/upload', { method: 'POST', body: fd })
      const upBody = await up.json()
      if (!up.ok) throw new Error(upBody.error ?? 'No se pudo subir el archivo')

      const res = await fetch('/api/documentos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          title: title.trim(),
          storageKey: upBody.storageKey,
          mimeType: file.type || null,
          sizeBytes: file.size,
          vehicleId: vehicleId || null,
          driverId: driverId || null,
          vendorName: kind === 'VENDOR_INVOICE' && vendorName ? vendorName : null,
          amount: kind === 'VENDOR_INVOICE' && amount ? Number(amount.replace(/\./g, '')) : null,
          issueDate: kind === 'VENDOR_INVOICE' ? issueDate : null,
          transactionIds: checked,
        }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'No se pudo guardar el documento')
      router.push(`/documentos/${body.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="file">Archivo (imagen o PDF)</Label>
        <Input
          id="file"
          type="file"
          accept="image/*,application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null
            setFile(f)
            if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, ''))
          }}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="title">Título</Label>
        <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="kind">Tipo</Label>
          <select id="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={selectClass}>
            {KINDS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="vehicle">Vehículo (opcional)</Label>
          <select id="vehicle" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className={selectClass}>
            <option value="">—</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} · {v.alias}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="driver">Conductor (opcional)</Label>
        <select id="driver" value={driverId} onChange={(e) => setDriverId(e.target.value)} className={selectClass}>
          <option value="">—</option>
          {drivers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {kind === 'VENDOR_INVOICE' && (
        <div className="space-y-3 rounded-xl border p-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="vendor">Proveedor</Label>
              <Input id="vendor" value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="Taller X" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="amount">Total factura</Label>
              <Input id="amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="issue">Fecha de la factura</Label>
            <Input id="issue" type="date" value={issueDate} max={today()} onChange={(e) => setIssueDate(e.target.value)} />
          </div>

          {vehicleId && (
            <div className="space-y-1.5">
              <Label>Ligar a gastos sin factura de este carro</Label>
              {shownUnbilled.length === 0 ? (
                <p className="text-xs text-muted-foreground">No hay gastos sin factura.</p>
              ) : (
                <ul className="space-y-1">
                  {shownUnbilled.map((t) => (
                    <li key={t.id}>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={checked.includes(t.id)} onChange={() => toggle(t.id)} />
                        <span className="flex-1">
                          {t.category ?? t.kind} · {formatCurrency(t.amount)}
                        </span>
                        <span className="text-xs text-muted-foreground">{formatDate(t.date)}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? 'Guardando…' : 'Guardar documento'}
      </Button>
    </form>
  )
}
