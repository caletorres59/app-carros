'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { WORKED_STATUS_LABEL } from '@/domain/labels'
import type { WorkedStatus } from '@prisma/client'
import type { MatrixRow } from '@/lib/services/worked-days'
import { X } from 'lucide-react'

const STATUSES: WorkedStatus[] = ['WORKED', 'NOT_WORKED', 'WORKSHOP', 'HOLIDAY']

const CELL: Record<WorkedStatus, string> = {
  WORKED: 'bg-emerald-500 text-white',
  NOT_WORKED: 'bg-red-400 text-white',
  WORKSHOP: 'bg-blue-400 text-white',
  HOLIDAY: 'bg-amber-300 text-amber-900',
}
const CHIP: Record<WorkedStatus, string> = {
  WORKED: 'bg-emerald-100 text-emerald-800',
  NOT_WORKED: 'bg-red-100 text-red-800',
  WORKSHOP: 'bg-blue-100 text-blue-800',
  HOLIDAY: 'bg-amber-100 text-amber-900',
}

interface Props {
  year: number
  month: number // 1-12
  daysInMonth: number
  rows: MatrixRow[]
}

/** Lunes (YYYY-MM-DD) de la semana ISO de una fecha. */
function mondayOf(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month - 1, day, 12))
  const wd = d.getUTCDay()
  d.setUTCDate(d.getUTCDate() + (wd === 0 ? -6 : 1 - wd))
  return d.toISOString().slice(0, 10)
}

export function WorkedDaysGrid({ year, month, daysInMonth, rows: initialRows }: Props) {
  const router = useRouter()
  const [rows, setRows] = useState(initialRows)
  const [sel, setSel] = useState<{ vehicleId: string; day: number } | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const dayNums = Array.from({ length: daysInMonth }, (_, i) => i + 1)
  const iso = (day: number) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const weekdayShort = (day: number) =>
    ['D', 'L', 'M', 'M', 'J', 'V', 'S'][new Date(Date.UTC(year, month - 1, day)).getUTCDay()]

  const selRow = sel ? rows.find((r) => r.vehicleId === sel.vehicleId) ?? null : null
  const selCell = sel && selRow ? selRow.days[sel.day - 1] : null

  async function apply(status: WorkedStatus | null) {
    if (!sel) return
    setBusy(true)
    setError('')
    try {
      const res = status
        ? await fetch('/api/worked-days', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              vehicleId: sel.vehicleId,
              date: iso(sel.day),
              status,
              notes: note || null,
            }),
          })
        : await fetch('/api/worked-days', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ vehicleId: sel.vehicleId, date: iso(sel.day) }),
          })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Error')
      setRows((prev) =>
        prev.map((r) =>
          r.vehicleId === sel.vehicleId
            ? {
                ...r,
                days: r.days.map((c, i) =>
                  i === sel.day - 1 ? { status, notes: status ? note || null : null } : c,
                ),
              }
            : r,
        ),
      )
      setSel(null)
      setNote('')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setBusy(false)
    }
  }

  async function aplicarDescuento(vehicleId: string, weekStart: string) {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/worked-days/ajuste', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vehicleId, weekStart }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'Error')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setBusy(false)
    }
  }

  // Semanas del mes con días no trabajados (para el panel de descuentos).
  const semanasConNoTrabajo = rows.flatMap((r) => {
    const weeks = new Map<string, number>()
    r.days.forEach((c, i) => {
      if (c.status === 'NOT_WORKED' || c.status === 'WORKSHOP') {
        const wk = mondayOf(year, month, i + 1)
        weeks.set(wk, (weeks.get(wk) ?? 0) + 1)
      }
    })
    return [...weeks.entries()].map(([weekStart, dias]) => ({
      vehicleId: r.vehicleId,
      plate: r.plate,
      weekStart,
      dias,
    }))
  })

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="overflow-x-auto border rounded-xl bg-background">
        <table className="text-xs border-collapse">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-background px-3 py-2 text-left font-medium border-b border-r min-w-[110px]">
                Carro
              </th>
              {dayNums.map((d) => (
                <th key={d} className="px-0 py-1 text-center font-normal border-b w-7">
                  <div className="text-muted-foreground text-[10px] leading-none">{weekdayShort(d)}</div>
                  <div className="leading-tight">{d}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.vehicleId}>
                <td className="sticky left-0 z-10 bg-background px-3 py-1.5 border-b border-r">
                  <div className="font-mono font-semibold">{r.plate}</div>
                  <div className="text-[10px] text-muted-foreground">{r.alias}</div>
                </td>
                {r.days.map((c, i) => {
                  const day = i + 1
                  const isSel = sel?.vehicleId === r.vehicleId && sel?.day === day
                  return (
                    <td key={day} className="border-b p-0.5 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setSel({ vehicleId: r.vehicleId, day })
                          setNote(c.notes ?? '')
                        }}
                        className={cn(
                          'h-6 w-6 rounded text-[10px] font-semibold transition-all',
                          c.status ? CELL[c.status] : 'bg-muted/50 text-muted-foreground hover:bg-muted',
                          isSel && 'ring-2 ring-offset-1 ring-foreground',
                        )}
                        title={c.notes ?? undefined}
                      >
                        {c.status ? WORKED_STATUS_LABEL[c.status][0] : ''}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-3 text-xs">
        {STATUSES.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={cn('h-3 w-3 rounded', CELL[s])} /> {WORKED_STATUS_LABEL[s]}
          </span>
        ))}
      </div>

      {/* Editor del día seleccionado */}
      {sel && selRow && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background p-4 shadow-lg md:static md:border md:rounded-xl md:shadow-sm">
          <div className="max-w-3xl mx-auto space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">
                <span className="font-mono">{selRow.plate}</span> · {sel.day} {month}/{year}
                {selCell?.status && (
                  <span className={cn('ml-2 text-xs rounded px-1.5 py-0.5', CHIP[selCell.status])}>
                    {WORKED_STATUS_LABEL[selCell.status]}
                  </span>
                )}
              </p>
              <button type="button" onClick={() => setSel(null)} className="text-muted-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STATUSES.map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={selCell?.status === s ? 'default' : 'outline'}
                  disabled={busy}
                  onClick={() => apply(s)}
                >
                  {WORKED_STATUS_LABEL[s]}
                </Button>
              ))}
            </div>
            <Input
              placeholder="Nota del día (opcional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-8"
            />
            {selCell?.status && (
              <button
                type="button"
                disabled={busy}
                onClick={() => apply(null)}
                className="text-xs text-muted-foreground hover:text-destructive"
              >
                Quitar la marca
              </button>
            )}
          </div>
        </div>
      )}

      {/* Descuentos de cuota */}
      {semanasConNoTrabajo.length > 0 && (
        <div className="rounded-xl border p-3 space-y-2">
          <h3 className="text-sm font-medium">Descuentos de cuota por días no trabajados</h3>
          <ul className="space-y-1.5">
            {semanasConNoTrabajo.map((s) => (
              <li key={`${s.vehicleId}-${s.weekStart}`} className="flex items-center gap-2 text-sm">
                <span className="font-mono text-xs">{s.plate}</span>
                <span className="flex-1 text-muted-foreground">
                  semana del {s.weekStart} · {s.dias} día{s.dias === 1 ? '' : 's'}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  disabled={busy}
                  onClick={() => aplicarDescuento(s.vehicleId, s.weekStart)}
                >
                  Aplicar descuento
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Descuenta cuota ÷ 6 por cada día. Se aplica una sola vez por semana.
          </p>
        </div>
      )}
    </div>
  )
}
