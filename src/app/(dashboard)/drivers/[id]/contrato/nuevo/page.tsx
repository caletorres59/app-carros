import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireCan } from '@/lib/auth/policy'
import { getDriver } from '@/lib/services/drivers'
import { ContractForm } from '@/components/contratos/ContractForm'

interface Props {
  params: Promise<{ id: string }>
}

export default async function NuevoContratoPage({ params }: Props) {
  await requireCan('contracts:manage')
  const { id } = await params
  const driver = await getDriver(id)
  if (!driver) notFound()

  const current = driver.assignments.find((a) => a.isCurrent)

  return (
    <div className="max-w-lg mx-auto p-4 md:p-8">
      <div className="mb-6">
        <Link
          href={`/drivers/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="h-4 w-4" /> Volver
        </Link>
        <h1 className="text-xl font-semibold">
          Contrato · {driver.firstName} {driver.lastName}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Guardá el PDF del contrato firmado y sus datos básicos.
        </p>
      </div>
      <ContractForm
        driverId={driver.id}
        defaultWeeklyRate={current?.weeklyRate}
        defaultVehicleId={current?.vehicleId}
      />
    </div>
  )
}
