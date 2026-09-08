import { requireCan } from '@/lib/auth/policy'
import { getNovedad } from '@/lib/services/novedades'
import { notFound } from 'next/navigation'
import { NOVEDAD_CATEGORY_LABEL, NOVEDAD_STATUS_LABEL } from '@/domain/labels'
import { formatDate } from '@/lib/utils'
import { NovedadTallerPanel } from '@/components/taller/NovedadTallerPanel'
import { ArrowLeft } from 'lucide-react'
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

export default async function TallerNovedadPage({ params }: Props) {
  const session = await requireCan('taller:read')
  const { id } = await params
  const novedad = await getNovedad(id, session)
  if (!novedad) notFound()

  return (
    <div className="space-y-4">
      <Link href="/taller" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Novedades
      </Link>

      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold">{NOVEDAD_CATEGORY_LABEL[novedad.category]}</h1>
          <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${STATUS_STYLE[novedad.status]}`}>
            {NOVEDAD_STATUS_LABEL[novedad.status]}
          </span>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          <span className="font-mono font-semibold">{novedad.vehicle.plate}</span> · {novedad.vehicle.alias} · reportó{' '}
          {novedad.reportedBy.name}
        </p>
        <p className="text-xs text-muted-foreground">
          Ocurrió {formatDate(novedad.occurredAt)}
          {novedad.location ? ` · ${novedad.location}` : ''}
        </p>
      </div>

      <p className="text-sm whitespace-pre-wrap bg-background rounded-xl p-4 shadow-sm">{novedad.description}</p>

      {novedad.photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {novedad.photos.map((p) =>
            p.url ? (
              <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="Foto de la novedad" className="rounded-lg w-full h-24 object-cover" />
              </a>
            ) : null,
          )}
        </div>
      )}

      <NovedadTallerPanel
        novedadId={novedad.id}
        vehicleId={novedad.vehicleId}
        status={novedad.status}
        mechanicNotes={novedad.mechanicNotes}
        appointmentAt={novedad.appointmentAt ? formatDate(novedad.appointmentAt) : null}
        appointmentNote={novedad.appointmentNote}
        resolutionNote={novedad.resolutionNote}
      />
    </div>
  )
}
