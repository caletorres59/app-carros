import { requireCan } from '@/lib/auth/policy'
import { PagoForm } from '@/components/pagos/PagoForm'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

interface Props {
  searchParams: Promise<{ vehicleId?: string; weekStart?: string }>
}

export default async function NuevoPagoPage({ searchParams }: Props) {
  await requireCan('payments:write')
  const { vehicleId, weekStart } = await searchParams

  return (
    <div className="max-w-lg mx-auto p-4 md:p-8">
      <div className="mb-6">
        <Link
          href="/pagos"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </Link>
        <h1 className="text-xl font-semibold">Registrar pago</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Pago semanal de un conductor, con comprobante Nequi opcional.
        </p>
      </div>
      <PagoForm defaultVehicleId={vehicleId} defaultWeekStart={weekStart} />
    </div>
  )
}
