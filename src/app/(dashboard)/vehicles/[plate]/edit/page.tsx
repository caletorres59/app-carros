import { auth } from '@/lib/auth'
import { getVehicleByPlate } from '@/lib/services/vehicles'
import { notFound } from 'next/navigation'
import { VehicleEditForm } from '@/components/vehicles/VehicleEditForm'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

interface Props {
  params: Promise<{ plate: string }>
}

export default async function VehicleEditPage({ params }: Props) {
  const session = await auth()
  if (session?.user?.role === 'DRIVER') notFound()
  const { plate } = await params

  const vehicle = await getVehicleByPlate(plate)
  if (!vehicle) notFound()

  return (
    <div className="max-w-lg mx-auto p-4 md:p-8">
      <div className="mb-6">
        <Link
          href={`/vehicles/${vehicle.plate}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="h-4 w-4" /> Volver al vehículo
        </Link>
        <h1 className="text-xl font-semibold">Editar vehículo</h1>
        <p className="font-mono text-sm text-muted-foreground mt-0.5">
          {vehicle.plate} · {vehicle.alias}
        </p>
      </div>
      <VehicleEditForm
        vehicle={{
          id: vehicle.id,
          plate: vehicle.plate,
          alias: vehicle.alias,
          status: vehicle.status,
          currentKm: vehicle.currentKm,
          soatExpiry: vehicle.soatExpiry,
          tecnoExpiry: vehicle.tecnoExpiry,
          notes: vehicle.notes,
        }}
      />
    </div>
  )
}
