import { requireSession } from '@/lib/auth/policy'
import { getNovedad } from '@/lib/services/novedades'
import { notFound } from 'next/navigation'
import { NOVEDAD_CATEGORY_LABEL, NOVEDAD_STATUS_LABEL } from '@/domain/labels'
import { formatDate } from '@/lib/utils'
import { ArrowLeft, CalendarClock } from 'lucide-react'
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

export default async function PortalNovedadPage({ params }: Props) {
  const session = await requireSession()
  const { id } = await params
  const novedad = await getNovedad(id, session)
  if (!novedad) notFound()

  return (
    <div className="space-y-5">
      <Link href="/portal" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Mis novedades
      </Link>

      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{NOVEDAD_CATEGORY_LABEL[novedad.category]}</h1>
        <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${STATUS_STYLE[novedad.status]}`}>
          {NOVEDAD_STATUS_LABEL[novedad.status]}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {novedad.vehicle.plate} · {formatDate(novedad.occurredAt)}
        {novedad.location ? ` · ${novedad.location}` : ''}
      </p>

      <p className="text-sm whitespace-pre-wrap bg-background rounded-xl p-4 shadow-sm">{novedad.description}</p>

      {novedad.appointmentAt && novedad.status !== 'RESUELTA' && (
        <div className="bg-violet-50 rounded-xl p-4 text-sm">
          <p className="font-medium text-violet-900 flex items-center gap-1.5">
            <CalendarClock className="h-4 w-4" /> Cita en el taller · {formatDate(novedad.appointmentAt)}
          </p>
          {novedad.appointmentNote && <p className="text-violet-800 mt-1">{novedad.appointmentNote}</p>}
        </div>
      )}

      {novedad.photos.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {novedad.photos.map((p) =>
            p.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.id} src={p.url} alt="Foto de la novedad" className="rounded-xl w-full h-40 object-cover" />
            ) : null
          )}
        </div>
      )}

      {novedad.status === 'RESUELTA' && novedad.resolutionNote && (
        <div className="bg-emerald-50 rounded-xl p-4 text-sm">
          <p className="font-medium text-emerald-900">Resolución</p>
          <p className="text-emerald-800 mt-1 whitespace-pre-wrap">{novedad.resolutionNote}</p>
        </div>
      )}
    </div>
  )
}
