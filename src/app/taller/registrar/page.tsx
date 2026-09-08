import { requireCan } from '@/lib/auth/policy'
import { listVehicles } from '@/lib/services/vehicles'
import { WorkshopVisitForm } from '@/components/taller/WorkshopVisitForm'

interface Props {
  searchParams: Promise<{ vehicleId?: string; novedadId?: string }>
}

export default async function TallerRegistrarPage({ searchParams }: Props) {
  await requireCan('maintenance:register')
  const { vehicleId, novedadId } = await searchParams
  const vehicles = await listVehicles()

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Registrar trabajo</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Lo que registres entra directo a la hoja de vida del carro y al libro.
        </p>
      </div>

      <WorkshopVisitForm
        vehicles={vehicles.map((v) => ({ id: v.id, plate: v.plate, alias: v.alias }))}
        defaultVehicleId={vehicleId ?? null}
        novedadId={novedadId ?? null}
      />
    </div>
  )
}
