import { requireCan } from '@/lib/auth/policy'
import { getVehicleHistory } from '@/lib/services/vehicle-history'
import { VehicleHistoryTimeline } from '@/components/vehicle-history/VehicleHistoryTimeline'
import { notFound } from 'next/navigation'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, Wrench } from 'lucide-react'
import Link from 'next/link'

interface Props {
  params: Promise<{ plate: string }>
}

export default async function TallerCarroPage({ params }: Props) {
  await requireCan('taller:read')
  const { plate } = await params
  const { vehicle, events } = await getVehicleHistory(plate)
  if (!vehicle) notFound()

  const maints = events.filter((e) => e.kind === 'maint')
  const gastoTaller = maints.reduce((s, e) => s + (e.kind === 'maint' ? e.cost : 0), 0)

  return (
    <div className="space-y-4">
      <Link
        href="/taller/carros"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Carros
      </Link>

      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-xl font-bold tracking-widest">{vehicle.plate}</h1>
            <Badge variant="secondary" className="text-xs">{vehicle.alias}</Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {vehicle.brand} {vehicle.model}
            {vehicle.year ? ` · ${vehicle.year}` : ''}
            {vehicle.currentKm ? ` · ${vehicle.currentKm.toLocaleString('es-CO')} km` : ''}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="bg-background rounded-xl p-3 shadow-sm text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Intervenciones</p>
          <p className="font-bold">{maints.length}</p>
        </div>
        <div className="bg-background rounded-xl p-3 shadow-sm text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Gasto de taller</p>
          <p className="font-bold text-red-700">{formatCurrency(gastoTaller)}</p>
        </div>
      </div>

      <Link
        href={`/taller/registrar?vehicleId=${vehicle.id}`}
        className="flex items-center justify-center gap-2 rounded-xl border border-primary text-primary py-3 text-sm font-medium"
      >
        <Wrench className="h-4 w-4" /> Registrar un trabajo en este carro
      </Link>

      <VehicleHistoryTimeline events={events} />

      <p className="text-xs text-muted-foreground text-center">
        Última: {events[0] ? formatDate(events[0].date) : '—'}
      </p>
    </div>
  )
}
