'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { formatCurrency, formatDate } from '@/lib/utils'

interface Vehicle {
  id: string
  plate: string
  alias: string
  status: string
}

interface Props {
  defaultVehicleId?: string
  defaultWeekStart?: string
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

/** Lunes (YYYY-MM-DD, UTC) de la semana ISO que contiene `iso`. */
function mondayOf(iso: string): string {
  const d = new Date(`${iso}T12:00:00.000Z`)
  const day = d.getUTCDay() // 0=dom … 6=sáb
  d.setUTCDate(d.getUTCDate() + (day === 0 ? -6 : 1 - day))
  return d.toISOString().slice(0, 10)
}

/** Las últimas `n` semanas ISO (lunes), de más reciente a más antigua. */
function recentWeeks(n: number): string[] {
  const weeks: string[] = []
  const start = new Date(`${mondayOf(today())}T12:00:00.000Z`)
  for (let i = 0; i < n; i++) {
    weeks.push(start.toISOString().slice(0, 10))
    start.setUTCDate(start.getUTCDate() - 7)
  }
  return weeks
}

export function PagoForm({ defaultVehicleId, defaultWeekStart }: Props) {
  const router = useRouter()
  const weeks = recentWeeks(12)

  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [vehicleId, setVehicleId] = useState(defaultVehicleId ?? '')
  const [weekStart, setWeekStart] = useState(defaultWeekStart ? mondayOf(defaultWeekStart) : weeks[0])
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [file, setFile] = useState<File | null>(null)

  const [conductor, setConductor] = useState<string | null>(null)
  const [falta, setFalta] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch('/api/vehicles')
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Vehicle[]) => {
        const active = list.filter((v) => v.status === 'ACTIVE')
        setVehicles(active)
        if (!defaultVehicleId && active[0]) setVehicleId(active[0].id)
      })
      .catch(() => setError('No se pudieron cargar los vehículos'))
  }, [defaultVehicleId])

  useEffect(() => {
    if (!vehicleId || !weekStart) return
    const ctrl = new AbortController()
    fetch(`/api/charges?vehicleId=${vehicleId}&weekStart=${weekStart}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.assignment) {
          setConductor(null)
          setFalta(null)
          return
        }
        setConductor(data.assignment.conductor)
        const f = data.charge ? data.charge.falta : data.assignment.weeklyRate
        setFalta(f)
        setAmount(String(f > 0 ? f : data.assignment.weeklyRate))
      })
      .catch(() => {})
    return () => ctrl.abort()
  }, [vehicleId, weekStart])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!vehicleId) return setError('Elegí el vehículo')
    const monto = Number(amount.replace(/\./g, ''))
    if (!monto || monto <= 0) return setError('Ingresá un monto válido')

    setLoading(true)
    try {
      let receiptKey: string | null = null
      if (file) {
        const fd = new FormData()
        fd.append('files', file)
        const up = await fetch('/api/pagos/upload', { method: 'POST', body: fd })
        const upBody = await up.json()
        if (!up.ok) throw new Error(upBody.error ?? 'No se pudo subir el comprobante')
        receiptKey = upBody.receiptKey
      }

      const res = await fetch('/api/pagos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vehicleId, weekStart, amount: monto, date, receiptKey, notes: notes || null }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'No se pudo registrar el pago')
      router.push('/pagos/historial')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
      setLoading(false)
    }
  }

  const selectClass = 'w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="vehicle">Vehículo</Label>
        <select id="vehicle" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className={selectClass}>
          {vehicles.length === 0 && <option value="">Cargando…</option>}
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.plate} · {v.alias}
            </option>
          ))}
        </select>
        {conductor && <p className="text-xs text-muted-foreground">Conductor: {conductor}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="week">Semana que cubre</Label>
        <select id="week" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} className={selectClass}>
          {weeks.map((w) => (
            <option key={w} value={w}>
              Semana del {formatDate(w)}
            </option>
          ))}
        </select>
        {falta !== null && (
          <p className="text-xs text-muted-foreground">
            {falta > 0 ? `Falta ${formatCurrency(falta)} esta semana` : 'Semana al día'}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="amount">Monto</Label>
          <Input
            id="amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="270000"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="date">Fecha del pago</Label>
          <Input id="date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} required />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="receipt">Comprobante (opcional)</Label>
        <Input
          id="receipt"
          type="file"
          accept="image/*,application/pdf"
          capture="environment"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Nota (opcional)</Label>
        <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? 'Guardando…' : 'Registrar pago'}
      </Button>
    </form>
  )
}
