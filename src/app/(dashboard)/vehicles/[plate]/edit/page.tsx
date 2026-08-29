import { db } from '@/lib/db'
import { auth } from '@/lib/auth'
import { notFound } from 'next/navigation'
import { VehicleEditForm } from '@/components/vehicles/VehicleEditForm'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

interface Props {
  params: Promise<{ plate: string }>
}

export default async function VehicleEditPage({ params }: Props) {
  await auth()
  const { plate } = await params

  const vehicle = await db.vehicle.findUnique({
    where: { plate: decodeURIComponent(plate) },
  })

  if (!vehicle) notFound()

  return (
    <div className="max-w-lg mx-auto p-4 md:p-8">
      <div className="mb-6">
        <Link
          href={`/vehicles/${vehicle.plate}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al vehículo
        </Link>
        <h1 className="text-xl font-semibold">Editar vehículo</h1>
        <p className="font-mono text-sm text-muted-foreground mt-0.5">
          {vehicle.plate} · {vehicle.alias}
        </p>
      </div>
      <VehicleEditForm vehicle={vehicle} />
    </div>
  )
}
