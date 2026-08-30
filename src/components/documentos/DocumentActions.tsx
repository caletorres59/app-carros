'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatCurrency, formatDate } from '@/lib/utils'
import { TX_KIND_LABEL } from '@/domain/labels'
import { Trash2, Plus, Link2 } from 'lucide-react'

const CATEGORIES = [
  'Cambio de aceite', 'Llantas', 'Frenos', 'Suspensión', 'Distribución',
  'Eléctrico', 'Tecnomecánica', 'Lavado / parqueadero', 'Combustible',
  'Parqueadero', 'Impuesto', 'Otro',
]

interface LinkedTx {
  id: string
  date: string
  kind: string
  amount: number
  category: string | null
  plate: string
}
interface UnbilledTx {
  id: string
  date: string
  kind: string
  amount: number
  category: string | null
}

interface Props {
  docId: string
  isInvoice: boolean
  hasVehicle: boolean
  links: LinkedTx[]
  unbilled: UnbilledTx[]
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

export function DocumentActions({ docId, isInvoice, hasVehicle, links, unbilled }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // ligar existentes
  const [checked, setChecked] = useState<string[]>([])
  // partir en línea
  const [showLine, setShowLine] = useState(false)
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [date, setDate] = useState(today())

  async function call(url: string, opts: RequestInit) {
    setBusy(true)
    setError('')
    try {
      const res = await fetch(url, opts)
      if (!res.ok) {
        const b = await res.json().catch(() => ({}))
        throw new Error(b.error ?? 'Error')
      }
      router.refresh()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Transacciones ligadas */}
      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-2">
          Transacciones ligadas ({links.length})
        </h2>
        {links.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ninguna todavía.</p>
        ) : (
          <ul className="space-y-1.5">
            {links.map((t) => (
              <li key={t.id} className="flex items-center gap-2 bg-background rounded-lg px-3 py-2 shadow-sm text-sm">
                <span className="font-mono text-xs">{t.plate}</span>
                <span className="flex-1">
                  {t.category ?? TX_KIND_LABEL[t.kind as keyof typeof TX_KIND_LABEL]} · {formatCurrency(t.amount)}
                </span>
                <span className="text-xs text-muted-foreground">{formatDate(t.date)}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => call(`/api/documentos/${docId}/links?transactionId=${t.id}`, { method: 'DELETE' })}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label="Quitar"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isInvoice && hasVehicle && (
        <>
          {/* Ligar gastos existentes */}
          {unbilled.length > 0 && (
            <section className="rounded-xl border p-3 space-y-2">
              <h3 className="text-sm font-medium flex items-center gap-1.5">
                <Link2 className="h-4 w-4" /> Ligar gastos sin factura de este carro
              </h3>
              <ul className="space-y-1">
                {unbilled.map((t) => (
                  <li key={t.id}>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={checked.includes(t.id)}
                        onChange={() =>
                          setChecked((p) => (p.includes(t.id) ? p.filter((x) => x !== t.id) : [...p, t.id]))
                        }
                      />
                      <span className="flex-1">
                        {t.category ?? t.kind} · {formatCurrency(t.amount)}
                      </span>
                      <span className="text-xs text-muted-foreground">{formatDate(t.date)}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || checked.length === 0}
                onClick={async () => {
                  const ok = await call(`/api/documentos/${docId}/links`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ transactionIds: checked }),
                  })
                  if (ok) setChecked([])
                }}
              >
                Ligar {checked.length || ''}
              </Button>
            </section>
          )}

          {/* Partir factura en línea nueva */}
          <section className="rounded-xl border p-3 space-y-2">
            <button
              type="button"
              onClick={() => setShowLine((s) => !s)}
              className="text-sm font-medium flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" /> Agregar línea de gasto a esta factura
            </button>
            {showLine && (
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="lineAmount" className="text-xs">
                      Monto
                    </Label>
                    <Input
                      id="lineAmount"
                      inputMode="numeric"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="h-8"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="lineDate" className="text-xs">
                      Fecha
                    </Label>
                    <Input
                      id="lineDate"
                      type="date"
                      value={date}
                      max={today()}
                      onChange={(e) => setDate(e.target.value)}
                      className="h-8"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lineCat" className="text-xs">
                    Categoría
                  </Label>
                  <select
                    id="lineCat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-8 rounded-md border border-input bg-transparent px-2 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  size="sm"
                  disabled={busy || !amount}
                  onClick={async () => {
                    const ok = await call(`/api/documentos/${docId}/lineas`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ amount: Number(amount.replace(/\./g, '')), category, date }),
                    })
                    if (ok) {
                      setAmount('')
                      setShowLine(false)
                    }
                  }}
                >
                  Crear línea
                </Button>
              </div>
            )}
          </section>
        </>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          const ok = await call(`/api/documentos/${docId}`, { method: 'DELETE' })
          if (ok) router.push('/documentos')
        }}
        className="text-xs text-muted-foreground hover:text-destructive inline-flex items-center gap-1"
      >
        <Trash2 className="h-3 w-3" /> Archivar documento
      </button>
    </div>
  )
}
