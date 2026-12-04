import { requireSession, can } from '@/lib/auth/policy'
import { getVehicleHistory } from '@/lib/services/vehicle-history'
import { VehicleHistoryTimeline } from '@/components/vehicle-history/VehicleHistoryTimeline'
import { notFound } from 'next/navigation'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

interface Props {
  params: Promise<{ plate: string }>
}

export default async function HojaDeVidaVehiculoPage({ params }: Props) {
  const session = await requireSession()
  if (!can(session, 'vehicleHistory:read')) notFound()
  const { plate } = await params
  const { vehicle, events } = await getVehicleHistory(plate)
  if (!vehicle) notFound()

  const maints = events.filter((e) => e.kind === 'maint')
  const gastoTaller = maints.reduce((s, e) => s + (e.kind === 'maint' ? e.cost : 0), 0)
  const ultima = events[0] ?? null

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-6">
      <Link href="/hoja-de-vida" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Hoja de vida
      </Link>

      <div>
        <div className="flex items-center gap-2">
          <h1 className="font-mono text-2xl font-bold tracking-widest">{vehicle.plate}</h1>
          <Badge variant="secondary" className="text-sm">{vehicle.alias}</Badge>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          {vehicle.brand} {vehicle.model}{vehicle.year ? ` · ${vehicle.year}` : ''}
          {vehicle.currentKm ? ` · ${vehicle.currentKm.toLocaleString('es-CO')} km` : ''}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-background rounded-xl p-4 shadow-sm text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Intervenciones</p>
          <p className="font-bold text-base">{maints.length}</p>
        </div>
        <div className="bg-background rounded-xl p-4 shadow-sm text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Gasto de taller</p>
          <p className="font-bold text-base text-red-700">{formatCurrency(gastoTaller)}</p>
        </div>
        <div className="bg-background rounded-xl p-4 shadow-sm text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Última</p>
          <p className="font-bold text-base">{ultima ? formatDate(ultima.date) : '—'}</p>
        </div>
      </div>

      <VehicleHistoryTimeline events={events} />
    </div>
  )
}
