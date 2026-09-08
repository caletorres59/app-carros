'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { NovedadStatus } from '@prisma/client'
import { CalendarClock, Wrench, CheckCircle2 } from 'lucide-react'

interface Props {
  novedadId: string
  vehicleId: string
  status: NovedadStatus
  mechanicNotes: string | null
  appointmentAt: string | null // ya formateada, solo display
  appointmentNote: string | null
  resolutionNote: string | null
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

export function NovedadTallerPanel({
  novedadId,
  vehicleId,
  status,
  mechanicNotes,
  appointmentAt,
  appointmentNote,
  resolutionNote,
}: Props) {
  const router = useRouter()
  const [diag, setDiag] = useState(mechanicNotes ?? '')
  const [fecha, setFecha] = useState(today())
  const [nota, setNota] = useState('')
  const [resNote, setResNote] = useState(resolutionNote ?? '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState<string | null>(null)

  async function agendar() {
    setError('')
    setLoading('cita')
    const res = await fetch(`/api/novedades/${novedadId}/cita`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appointmentAt: fecha, appointmentNote: nota || null, mechanicNotes: diag || null }),
    })
    setLoading(null)
    if (!res.ok) {
      const b = await res.json().catch(() => ({}))
      return setError(b.error ?? 'No se pudo agendar')
    }
    router.refresh()
  }

  async function resolver() {
    setError('')
    if (resNote.trim().length < 3) return setError('Escribí qué se hizo antes de cerrar')
    setLoading('resolver')
    const res = await fetch(`/api/novedades/${novedadId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'RESUELTA', resolutionNote: resNote }),
    })
    setLoading(null)
    if (!res.ok) {
      const b = await res.json().catch(() => ({}))
      return setError(b.error ?? 'No se pudo cerrar')
    }
    router.refresh()
  }

  const resuelta = status === 'RESUELTA'

  return (
    <div className="space-y-4">
      {appointmentAt && (
        <div className="rounded-xl bg-violet-50 p-3.5 text-sm">
          <p className="font-medium text-violet-900 flex items-center gap-1.5">
            <CalendarClock className="h-4 w-4" /> Cita agendada · {appointmentAt}
          </p>
          {appointmentNote && <p className="text-violet-800 mt-0.5">{appointmentNote}</p>}
        </div>
      )}

      {!resuelta && (
        <>
          <div className="bg-background rounded-xl p-4 shadow-sm space-y-3">
            <Label htmlFor="diag" className="text-sm font-semibold">
              Diagnóstico — cómo lo vas a atacar
            </Label>
            <Textarea
              id="diag"
              rows={3}
              value={diag}
              onChange={(e) => setDiag(e.target.value)}
              placeholder="Ej: es la correa de repartición, hay que cambiarla con el tensor"
            />
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="fecha" className="text-xs">Fecha de la cita</Label>
                <Input id="fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nota" className="text-xs">Nota para el conductor</Label>
                <Input
                  id="nota"
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  placeholder="traer temprano"
                />
              </div>
            </div>
            <Button size="sm" onClick={agendar} disabled={loading !== null} className="gap-1.5">
              <CalendarClock className="h-4 w-4" />
              {loading === 'cita' ? '…' : appointmentAt ? 'Actualizar cita' : 'Agendar cita en el taller'}
            </Button>
          </div>

          <Link
            href={`/taller/registrar?novedadId=${novedadId}&vehicleId=${vehicleId}`}
            className="flex items-center justify-center gap-2 rounded-xl border border-primary text-primary py-3 text-sm font-medium"
          >
            <Wrench className="h-4 w-4" /> Registrar el trabajo hecho
          </Link>

          <div className="bg-background rounded-xl p-4 shadow-sm space-y-3">
            <Label htmlFor="resNote" className="text-sm font-semibold">
              Cerrar la novedad
            </Label>
            <Textarea
              id="resNote"
              rows={2}
              value={resNote}
              onChange={(e) => setResNote(e.target.value)}
              placeholder="Qué se hizo / cómo quedó"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={resolver}
              disabled={loading !== null}
              className="gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              {loading === 'resolver' ? '…' : 'Marcar resuelta'}
            </Button>
          </div>
        </>
      )}

      {resuelta && resolutionNote && (
        <div className="rounded-xl bg-emerald-50 p-3.5 text-sm">
          <p className="font-medium text-emerald-900 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> Resuelta
          </p>
          <p className="text-emerald-800 mt-0.5 whitespace-pre-wrap">{resolutionNote}</p>
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
