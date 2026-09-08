import { auth } from '@/lib/auth'
import { listVehicles } from '@/lib/services/vehicles'
import { VEHICLE_STATUS_LABEL } from '@/domain/labels'
import { EstadoDocRow } from '@/components/vehicles/EstadoDocBadge'
import { Badge } from '@/components/ui/badge'
import { Car } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { VehicleStatus } from '@prisma/client'

const STATUS_STYLE: Record<VehicleStatus, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  WORKSHOP: 'bg-amber-100 text-amber-800',
  INACTIVE: 'bg-gray-100 text-gray-600',
  SOLD: 'bg-slate-100 text-slate-500',
}

const COLOR_MAP: Record<string, string> = {
  vinotinto: '#6b2737',
  azul: '#2563eb',
  gris: '#6b7280',
  blanco: '#f1f5f9',
  negro: '#1e293b',
  rojo: '#dc2626',
  plata: '#cbd5e1',
}

export default async function VehiclesPage() {
  await auth()
  const vehicles = await listVehicles()

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Vehículos</h1>
        <p className="text-sm text-muted-foreground mt-1">{vehicles.length} unidades en flota</p>
      </div>

      {vehicles.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Car className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p className="font-medium">Sin vehículos registrados</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {vehicles.map((v) => (
            <Link key={v.id} href={`/vehicles/${v.plate}`}>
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
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full border border-white shadow-sm shrink-0"
                      style={{ backgroundColor: COLOR_MAP[v.color.toLowerCase()] ?? '#94a3b8' }}
                    />
                    <span className="text-xs text-muted-foreground">{v.color}</span>
                  </div>
                  {v.currentAssignment && (
                    <span className="text-xs text-muted-foreground">
                      {v.currentAssignment.driver.firstName} {v.currentAssignment.driver.lastName}
                    </span>
                  )}
                </div>
                <div className="border-t pt-2 space-y-1.5">
                  <EstadoDocRow label="SOAT" expiry={v.soatExpiry} variant="card" />
                  <EstadoDocRow label="Tecno" expiry={v.tecnoExpiry} variant="card" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
