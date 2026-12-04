import { TransactionForm } from '@/components/transactions/TransactionForm'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

interface Props {
  searchParams: Promise<{ vehicleId?: string }>
}

export default async function NewTransactionPage({ searchParams }: Props) {
  const { vehicleId } = await searchParams

  return (
    <div className="max-w-lg mx-auto p-4 md:p-8">
      <div className="mb-6">
        <Link
          href="/transactions"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </Link>
        <h1 className="text-xl font-semibold">Nueva transacción</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Registra un ingreso, gasto o mantenimiento
        </p>
      </div>
      <TransactionForm defaultVehicleId={vehicleId} />
    </div>
  )
}
