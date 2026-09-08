import { requireCan } from '@/lib/auth/policy'
import { getNovedad } from '@/lib/services/novedades'
import { notFound } from 'next/navigation'
import { NOVEDAD_CATEGORY_LABEL, NOVEDAD_STATUS_LABEL } from '@/domain/labels'
import { formatDate } from '@/lib/utils'
import { NovedadActions } from '@/components/novedades/NovedadActions'
import { ArrowLeft, CalendarClock, Wrench } from 'lucide-react'
import Link from 'next/link'

interface Props {
  params: Promise<{ id: string }>
}

const STATUS_STYLE: Record<string, string> = {
  ABIERTA: 'bg-amber-100 text-amber-800',
  EN_REVISION: 'bg-blue-100 text-blue-800',
  AGENDADA: 'bg-violet-100 text-violet-800',
  RESUELTA: 'bg-emerald-100 text-emerald-800',
}

export default async function NovedadDetailPage({ params }: Props) {
  const session = await requireCan('novedades:read')
  const { id } = await params
  const novedad = await getNovedad(id, session)
  if (!novedad) notFound()

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-5">
      <Link href="/novedades" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Novedades
      </Link>

      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{NOVEDAD_CATEGORY_LABEL[novedad.category]}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            <span className="font-mono font-semibold">{novedad.vehicle.plate}</span> · {novedad.vehicle.alias}
            {' · '}reportó {novedad.reportedBy.name}
          </p>
          <p className="text-sm text-muted-foreground">
            Ocurrió {formatDate(novedad.occurredAt)}
            {novedad.location ? ` · ${novedad.location}` : ''}
          </p>
        </div>
        <span className={`text-xs font-medium rounded-full px-2 py-0.5 shrink-0 ${STATUS_STYLE[novedad.status]}`}>
          {NOVEDAD_STATUS_LABEL[novedad.status]}
        </span>
      </div>

      <p className="text-sm whitespace-pre-wrap bg-background rounded-xl p-4 shadow-sm">{novedad.description}</p>

      {novedad.mechanicNotes && (
        <div className="rounded-xl bg-blue-50 p-4 text-sm">
          <p className="font-medium text-blue-900 flex items-center gap-1.5">
            <Wrench className="h-4 w-4" /> Diagnóstico del mecánico
          </p>
          <p className="text-blue-800 mt-0.5 whitespace-pre-wrap">{novedad.mechanicNotes}</p>
        </div>
      )}

      {novedad.appointmentAt && (
        <div className="rounded-xl bg-violet-50 p-4 text-sm">
          <p className="font-medium text-violet-900 flex items-center gap-1.5">
            <CalendarClock className="h-4 w-4" /> Cita en el taller · {formatDate(novedad.appointmentAt)}
          </p>
          {novedad.appointmentNote && <p className="text-violet-800 mt-0.5">{novedad.appointmentNote}</p>}
        </div>
      )}

      {novedad.photos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {novedad.photos.map((p) =>
            p.url ? (
              <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="Foto de la novedad" className="rounded-xl w-full h-32 object-cover" />
              </a>
            ) : null
          )}
        </div>
      )}

      <NovedadActions novedadId={novedad.id} status={novedad.status} resolutionNote={novedad.resolutionNote} />

      {novedad.status === 'RESUELTA' && novedad.resolvedBy && (
        <p className="text-xs text-muted-foreground">
          Resuelta por {novedad.resolvedBy.name}
          {novedad.resolvedAt ? ` el ${formatDate(novedad.resolvedAt)}` : ''}
        </p>
      )}
    </div>
  )
}
