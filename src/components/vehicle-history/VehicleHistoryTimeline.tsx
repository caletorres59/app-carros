'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate, normalizeText, cn } from '@/lib/utils'
import { NOVEDAD_CATEGORY_LABEL, NOVEDAD_STATUS_LABEL } from '@/domain/labels'
import type { HistoryEvent } from '@/lib/services/vehicle-history'
import { Search, X, Wrench, AlertTriangle, FileText, Camera } from 'lucide-react'

interface Props {
  events: HistoryEvent[]
}

/** Categoría visible de un evento (para chips y filtro). */
function eventCategory(e: HistoryEvent): string {
  return e.kind === 'maint' ? e.category : NOVEDAD_CATEGORY_LABEL[e.category]
}

/** Texto donde busca el buscador. */
function haystack(e: HistoryEvent): string {
  const parts = [eventCategory(e), e.description]
  if (e.kind === 'maint' && e.vendorName) parts.push(e.vendorName)
  return normalizeText(parts.join(' '))
}

export function VehicleHistoryTimeline({ events }: Props) {
  const [query, setQuery] = useState('')
  const [activeCat, setActiveCat] = useState<string | null>(null)

  const chips = useMemo(() => {
    const counts = new Map<string, number>()
    for (const e of events) {
      const c = eventCategory(e)
      counts.set(c, (counts.get(c) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  }, [events])

  const filtered = useMemo(() => {
    const q = normalizeText(query.trim())
    return events.filter((e) => {
      if (activeCat && eventCategory(e) !== activeCat) return false
      if (q && !haystack(e).includes(q)) return false
      return true
    })
  }, [events, query, activeCat])

  const byYear = useMemo(() => {
    const groups = new Map<number, HistoryEvent[]>()
    for (const e of filtered) {
      const y = e.date.getUTCFullYear()
      const arr = groups.get(y) ?? []
      arr.push(e)
      groups.set(y, arr)
    }
    return [...groups.entries()].sort((a, b) => b[0] - a[0])
  }, [filtered])

  if (events.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        Este carro no tiene historial de taller ni novedades registradas.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar: batería, llantas, frenos…"
          className="h-10 pl-8 pr-8 text-sm"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label="Limpiar búsqueda"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {chips.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => setActiveCat((prev) => (prev === c.label ? null : c.label))}
              className={cn(
                'rounded-full px-2.5 py-1 text-xs font-medium border transition-colors',
                activeCat === c.label
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              )}
            >
              {c.label} <span className="opacity-60">{c.count}</span>
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground text-sm">
          Nada coincide con la búsqueda.
        </div>
      ) : (
        <div className="space-y-5">
          {byYear.map(([year, rows]) => (
            <div key={year} className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{year}</p>
              {rows.map((e) => (e.kind === 'maint' ? <MaintRow key={e.id} e={e} /> : <NovedadRow key={e.id} e={e} />))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function MaintRow({ e }: { e: Extract<HistoryEvent, { kind: 'maint' }> }) {
  const meta = [
    e.vendorName ? `taller ${e.vendorName}` : null,
    e.odometerKm ? `${e.odometerKm.toLocaleString('es-CO')} km` : null,
  ].filter(Boolean)

  return (
    <div className="flex items-start gap-3 bg-background rounded-xl p-3.5 shadow-sm">
      <div className="p-1.5 rounded-lg shrink-0 bg-blue-100 text-blue-800">
        <Wrench className="h-3.5 w-3.5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{e.category}</p>
        {e.description && e.description !== e.category && (
          <p className="text-xs text-muted-foreground">{e.description}</p>
        )}
        {meta.length > 0 && (
          <p className="text-xs text-muted-foreground mt-0.5">{meta.join(' · ')}</p>
        )}
        {(e.nextServiceKm || e.nextServiceDate) && (
          <p className="text-xs text-muted-foreground mt-0.5">
            Próximo:{' '}
            {[
              e.nextServiceKm ? `${e.nextServiceKm.toLocaleString('es-CO')} km` : null,
              e.nextServiceDate ? formatDate(e.nextServiceDate) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        {e.docs.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-2">
            {e.docs.map((d) => (
              <Link
                key={d.id}
                href={`/documentos/${d.id}`}
                className="text-xs text-blue-600 inline-flex items-center gap-1 hover:underline"
              >
                {d.isImage ? <Camera className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                {d.kind === 'VENDOR_INVOICE' ? 'factura' : d.isImage ? 'foto' : 'documento'}
              </Link>
            ))}
          </div>
        )}
      </div>
      <div className="text-right shrink-0">
        <p className="font-semibold text-sm text-red-700">{formatCurrency(e.cost)}</p>
        <p className="text-xs text-muted-foreground">{formatDate(e.date)}</p>
      </div>
    </div>
  )
}

function NovedadRow({ e }: { e: Extract<HistoryEvent, { kind: 'novedad' }> }) {
  return (
    <Link
      href={`/novedades/${e.id}`}
      className="flex items-start gap-3 bg-background rounded-xl p-3.5 shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="p-1.5 rounded-lg shrink-0 bg-amber-100 text-amber-800">
        <AlertTriangle className="h-3.5 w-3.5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium">{NOVEDAD_CATEGORY_LABEL[e.category]}</p>
          <Badge variant="outline" className="text-[10px]">{NOVEDAD_STATUS_LABEL[e.status]}</Badge>
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2">{e.description}</p>
        {e.photoCount > 0 && (
          <p className="text-xs text-muted-foreground mt-0.5 inline-flex items-center gap-1">
            <Camera className="h-3 w-3" /> {e.photoCount} foto{e.photoCount === 1 ? '' : 's'}
          </p>
        )}
      </div>
      <div className="text-right shrink-0">
        <p className="text-xs text-muted-foreground">reporte</p>
        <p className="text-xs text-muted-foreground">{formatDate(e.date)}</p>
      </div>
    </Link>
  )
}
