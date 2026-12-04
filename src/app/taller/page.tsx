import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { listTallerNovedades } from '@/lib/services/taller'
import { NOVEDAD_CATEGORY_LABEL, NOVEDAD_STATUS_LABEL } from '@/domain/labels'
import { formatDate } from '@/lib/utils'
import { ImageIcon, CalendarClock } from 'lucide-react'

const STATUS_STYLE: Record<string, string> = {
  ABIERTA: 'bg-amber-100 text-amber-800',
  EN_REVISION: 'bg-blue-100 text-blue-800',
  AGENDADA: 'bg-violet-100 text-violet-800',
  RESUELTA: 'bg-emerald-100 text-emerald-800',
}

export default async function TallerInboxPage() {
  await requireCan('taller:read')
  const novedades = await listTallerNovedades()
  const pendientes = novedades.filter((n) => n.status !== 'RESUELTA').length

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Novedades de la flota</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {pendientes === 0 ? 'Todo al día' : `${pendientes} sin resolver`}
        </p>
      </div>

      {novedades.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-10">Todavía no hay novedades.</p>
      ) : (
        <div className="space-y-2">
          {novedades.map((n) => (
            <Link
              key={n.id}
              href={`/taller/novedad/${n.id}`}
              className="block bg-background rounded-xl p-3.5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">
                  {NOVEDAD_CATEGORY_LABEL[n.category]}
                  <span className="text-muted-foreground font-normal"> · {n.vehicle.plate}</span>
                </span>
                <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${STATUS_STYLE[n.status]}`}>
                  {NOVEDAD_STATUS_LABEL[n.status]}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{n.description}</p>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                {n.reportedBy.name} · {formatDate(n.occurredAt)}
                {n._count.photos > 0 && (
                  <span className="inline-flex items-center gap-0.5">
                    <ImageIcon className="h-3 w-3" /> {n._count.photos}
                  </span>
                )}
                {n.appointmentAt && (
                  <span className="inline-flex items-center gap-0.5 text-violet-700">
                    <CalendarClock className="h-3 w-3" /> {formatDate(n.appointmentAt)}
                  </span>
                )}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
