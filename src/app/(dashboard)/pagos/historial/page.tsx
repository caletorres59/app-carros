import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { listPayments } from '@/lib/services/payments'
import { listVehicles } from '@/lib/services/vehicles'
import { PagosTabs } from '@/components/pagos/PagosTabs'
import { PaymentsTable } from '@/components/pagos/PaymentsTable'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'

interface Props {
  searchParams: Promise<{ vehicleId?: string; month?: string }>
}

export default async function HistorialPagosPage({ searchParams }: Props) {
  await requireCan('payments:read')
  const { vehicleId, month } = await searchParams

  const [rows, vehicles] = await Promise.all([
    listPayments({ vehicleId, month }),
    listVehicles(),
  ])

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Pagos</h1>
        <Link href="/pagos/nuevo">
          <Button size="sm" className="gap-1.5">
            <Plus className="h-4 w-4" /> Registrar pago
          </Button>
        </Link>
      </div>

      <PagosTabs active="/pagos/historial" />

      <form className="flex flex-wrap gap-2 text-sm" method="get">
        <select
          name="vehicleId"
          defaultValue={vehicleId ?? ''}
          className="h-9 rounded-md border border-input bg-transparent px-3"
        >
          <option value="">Todos los carros</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.plate} · {v.alias}
            </option>
          ))}
        </select>
        <input
          type="month"
          name="month"
          defaultValue={month ?? ''}
          className="h-9 rounded-md border border-input bg-transparent px-3"
        />
        <Button type="submit" size="sm" variant="outline" className="h-9">
          Filtrar
        </Button>
      </form>

      <p className="text-xs text-muted-foreground">{rows.length} pagos</p>
      <PaymentsTable rows={rows} />
    </div>
  )
}
