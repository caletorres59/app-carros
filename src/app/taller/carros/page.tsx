import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { listVehicles } from '@/lib/services/vehicles'
import { VEHICLE_STATUS_LABEL } from '@/domain/labels'
import { Badge } from '@/components/ui/badge'
import { ClipboardList } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { VehicleStatus } from '@prisma/client'

const STATUS_STYLE: Record<VehicleStatus, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  WORKSHOP: 'bg-amber-100 text-amber-800',
  INACTIVE: 'bg-gray-100 text-gray-600',
  SOLD: 'bg-slate-100 text-slate-500',
}

export default async function TallerCarrosPage() {
  await requireCan('taller:read')
  const vehicles = await listVehicles()

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Carros de la flota</h1>
        <p className="text-sm text-muted-foreground mt-1">Elegí un carro para ver su hoja de vida.</p>
      </div>

      <div className="space-y-2">
        {vehicles.map((v) => (
          <Link
            key={v.id}
            href={`/taller/carros/${v.plate}`}
            className="block bg-background rounded-xl p-3.5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-sm font-bold tracking-widest">{v.plate}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {v.brand} {v.model}
                  {v.year ? ` ${v.year}` : ''}
                  {v.currentKm ? ` · ${v.currentKm.toLocaleString('es-CO')} km` : ''}
                </p>
              </div>
              <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', STATUS_STYLE[v.status])}>
                {VEHICLE_STATUS_LABEL[v.status]}
              </span>
            </div>
            <div className="flex items-center justify-between mt-2">
              <Badge variant="secondary" className="text-xs font-medium">{v.alias}</Badge>
              <span className="inline-flex items-center gap-1 text-xs text-primary font-medium">
                <ClipboardList className="h-3.5 w-3.5" /> Hoja de vida
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
