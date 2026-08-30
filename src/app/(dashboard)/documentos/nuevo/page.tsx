import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { requireCan } from '@/lib/auth/policy'
import { DocumentForm } from '@/components/documentos/DocumentForm'

interface Props {
  searchParams: Promise<{ vehicleId?: string; linkTx?: string }>
}

export default async function NuevoDocumentoPage({ searchParams }: Props) {
  await requireCan('documents:write')
  const { vehicleId, linkTx } = await searchParams

  return (
    <div className="max-w-lg mx-auto p-4 md:p-8">
      <div className="mb-6">
        <Link
          href="/documentos"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="h-4 w-4" /> Volver
        </Link>
        <h1 className="text-xl font-semibold">Subir documento</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Comprobante, factura, foto legal o contrato. Se guarda y se asocia.
        </p>
      </div>
      <DocumentForm defaultVehicleId={vehicleId} linkTx={linkTx} />
    </div>
  )
}
