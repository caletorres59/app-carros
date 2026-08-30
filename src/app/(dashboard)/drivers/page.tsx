import { requireCan } from '@/lib/auth/policy'
import { listDrivers } from '@/lib/services/drivers'
import { DRIVER_STATUS_LABEL } from '@/domain/labels'
import { formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { CheckCircle2, CircleSlash } from 'lucide-react'
import Link from 'next/link'

export default async function DriversPage() {
  await requireCan('drivers:read')
  const drivers = await listDrivers()

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Conductores</h1>
        <p className="text-xs text-muted-foreground mt-1">
          {drivers.length} conductores · {drivers.filter((d) => d.hasAccess).length} con acceso a la app
        </p>
      </div>

      <div className="space-y-2">
        {drivers.map((d) => (
          <Link
            key={d.id}
            href={`/drivers/${d.id}`}
            className="flex items-center gap-3 bg-background rounded-xl p-3.5 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">
                {d.firstName} {d.lastName}
                {d.status !== 'ACTIVE' && (
                  <Badge variant="secondary" className="ml-2 text-xs font-normal">
                    {DRIVER_STATUS_LABEL[d.status]}
                  </Badge>
                )}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {d.vehicle ? `${d.vehicle.plate} · ${d.vehicle.alias}` : 'Sin vehículo asignado'}
                {d.phone ? ` · ${d.phone}` : ''}
              </p>
            </div>
            <div className="text-right shrink-0">
              {d.hasAccess ? (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> con acceso
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <CircleSlash className="h-3.5 w-3.5" /> sin acceso
                </span>
              )}
              {d.lastLoginAt && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  entró {formatDate(d.lastLoginAt)}
                </p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
