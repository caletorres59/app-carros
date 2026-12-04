import { requireSession } from '@/lib/auth/policy'
import { db } from '@/lib/db'
import { listMine } from '@/lib/services/novedades'
import { NOVEDAD_CATEGORY_LABEL, NOVEDAD_STATUS_LABEL } from '@/domain/labels'
import { formatDate } from '@/lib/utils'
import { Plus, ImageIcon } from 'lucide-react'
import Link from 'next/link'

const STATUS_STYLE: Record<string, string> = {
  ABIERTA: 'bg-amber-100 text-amber-800',
  EN_REVISION: 'bg-blue-100 text-blue-800',
  RESUELTA: 'bg-emerald-100 text-emerald-800',
}

export default async function PortalPage() {
  const session = await requireSession()
  const firstName = session.user.name?.split(' ')[0] ?? ''

  const vehicle = session.user.driverId
    ? await db.vehicle.findFirst({
        where: { assignments: { some: { driverId: session.user.driverId, isCurrent: true } } },
        select: { plate: true, alias: true },
      })
    : null

  const novedades = await listMine(session.user.id)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Hola {firstName}</h1>
        {vehicle && (
          <p className="text-sm text-muted-foreground mt-1">
            Tu vehículo: <span className="font-mono font-semibold">{vehicle.plate}</span> · {vehicle.alias}
          </p>
        )}
      </div>

      <Link
        href="/portal/nueva"
        className="flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-xl py-3 text-sm font-medium"
      >
        <Plus className="h-4 w-4" /> Reportar novedad
      </Link>

      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
          Mis novedades
        </h2>
        {novedades.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            Todavía no reportaste ninguna novedad.
          </p>
        ) : (
          <div className="space-y-2">
            {novedades.map((n) => (
              <Link key={n.id} href={`/portal/${n.id}`} className="block bg-background rounded-xl p-3.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{NOVEDAD_CATEGORY_LABEL[n.category]}</span>
                  <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${STATUS_STYLE[n.status]}`}>
                    {NOVEDAD_STATUS_LABEL[n.status]}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{n.description}</p>
                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                  {n.vehicle.plate} · {formatDate(n.occurredAt)}
                  {n._count.photos > 0 && (
                    <span className="inline-flex items-center gap-0.5">
                      <ImageIcon className="h-3 w-3" /> {n._count.photos}
                    </span>
                  )}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
