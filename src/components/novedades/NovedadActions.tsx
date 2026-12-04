'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import type { NovedadStatus } from '@prisma/client'

interface Props {
  novedadId: string
  status: NovedadStatus
  resolutionNote: string | null
}

const NEXT: Record<NovedadStatus, { label: string; to: NovedadStatus }[]> = {
  ABIERTA: [{ label: 'Marcar en revisión', to: 'EN_REVISION' }, { label: 'Resolver', to: 'RESUELTA' }],
  EN_REVISION: [{ label: 'Resolver', to: 'RESUELTA' }, { label: 'Reabrir', to: 'ABIERTA' }],
  AGENDADA: [{ label: 'Resolver', to: 'RESUELTA' }, { label: 'Reabrir', to: 'ABIERTA' }],
  RESUELTA: [{ label: 'Reabrir', to: 'ABIERTA' }],
}

export function NovedadActions({ novedadId, status, resolutionNote }: Props) {
  const router = useRouter()
  const [note, setNote] = useState(resolutionNote ?? '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState<NovedadStatus | null>(null)

  async function change(to: NovedadStatus) {
    setError('')
    if (to === 'RESUELTA' && note.trim().length < 3) {
      return setError('Escribí una nota de resolución antes de resolver')
    }
    setLoading(to)
    const res = await fetch(`/api/novedades/${novedadId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: to, resolutionNote: note || null }),
    })
    setLoading(null)
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return setError(body.error ?? 'No se pudo actualizar')
    }
    router.refresh()
  }

  return (
    <div className="bg-background rounded-xl p-4 shadow-sm space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Gestión</h2>
      <div className="space-y-1.5">
        <label htmlFor="note" className="text-xs text-muted-foreground">Nota de resolución</label>
        <Textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Qué se hizo / cómo se resolvió" />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2 flex-wrap">
        {NEXT[status].map((n) => (
          <Button key={n.to} size="sm" variant={n.to === 'RESUELTA' ? 'default' : 'outline'} disabled={loading !== null} onClick={() => change(n.to)}>
            {loading === n.to ? '…' : n.label}
          </Button>
        ))}
      </div>
    </div>
  )
}
