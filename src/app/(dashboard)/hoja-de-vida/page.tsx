import { requireSession, can } from '@/lib/auth/policy'
import { listVehicles } from '@/lib/services/vehicles'
import { VEHICLE_STATUS_LABEL } from '@/domain/labels'
import { Badge } from '@/components/ui/badge'
import { Car, ClipboardList } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cn } from '@/lib/utils'
import type { VehicleStatus } from '@prisma/client'

const STATUS_STYLE: Record<VehicleStatus, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  WORKSHOP: 'bg-amber-100 text-amber-800',
  INACTIVE: 'bg-gray-100 text-gray-600',
  SOLD: 'bg-slate-100 text-slate-500',
}

export default async function HojaDeVidaPage() {
  const session = await requireSession()
  if (!can(session, 'vehicleHistory:read')) notFound()
  const vehicles = await listVehicles()

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Hoja de vida</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Elige un carro para ver todo su historial de taller, repuestos y novedades.
        </p>
      </div>

      {vehicles.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Car className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p className="font-medium">Sin vehículos registrados</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {vehicles.map((v) => (
            <Link key={v.id} href={`/hoja-de-vida/${v.plate}`}>
              <div className="bg-background rounded-xl p-4 shadow-sm border-0 hover:shadow-md transition-shadow cursor-pointer space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-mono text-sm font-bold tracking-widest">{v.plate}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {v.brand} {v.model}{v.year ? ` ${v.year}` : ''}
                    </p>
                  </div>
                  <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', STATUS_STYLE[v.status])}>
                    {VEHICLE_STATUS_LABEL[v.status]}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <Badge variant="secondary" className="text-xs font-medium">{v.alias}</Badge>
                  {v.currentKm && (
                    <span className="text-xs text-muted-foreground">
                      {v.currentKm.toLocaleString('es-CO')} km
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-primary font-medium">
                  <ClipboardList className="h-3.5 w-3.5" /> Ver hoja de vida
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
