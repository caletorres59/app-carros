import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { listDocuments } from '@/lib/services/documents'
import { listVehicles } from '@/lib/services/vehicles'
import { DocumentGrid } from '@/components/documentos/DocumentGrid'
import { Button } from '@/components/ui/button'
import { DOC_KIND_LABEL } from '@/domain/labels'
import { Plus } from 'lucide-react'
import type { DocKind } from '@prisma/client'

interface Props {
  searchParams: Promise<{ kind?: string; vehicleId?: string; month?: string; sinFactura?: string }>
}

export default async function DocumentosPage({ searchParams }: Props) {
  await requireCan('documents:read')
  const sp = await searchParams

  const [docs, vehicles] = await Promise.all([
    listDocuments({
      kind: (sp.kind as DocKind | undefined) || undefined,
      vehicleId: sp.vehicleId || undefined,
      month: sp.month || undefined,
      sinFactura: sp.sinFactura === '1',
    }),
    listVehicles(),
  ])

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Documentos</h1>
          <p className="text-sm text-muted-foreground mt-1">{docs.length} documentos</p>
        </div>
        <Link href="/documentos/nuevo">
          <Button size="sm" className="gap-1.5">
            <Plus className="h-4 w-4" /> Subir documento
          </Button>
        </Link>
      </div>

      <form className="flex flex-wrap gap-2 text-sm" method="get">
        <select name="kind" defaultValue={sp.kind ?? ''} className="h-9 rounded-md border border-input bg-transparent px-3">
          <option value="">Todos los tipos</option>
          {(Object.entries(DOC_KIND_LABEL) as [string, string][]).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select
          name="vehicleId"
          defaultValue={sp.vehicleId ?? ''}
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
          defaultValue={sp.month ?? ''}
          className="h-9 rounded-md border border-input bg-transparent px-3"
        />
        <label className="flex items-center gap-1.5 px-2">
          <input type="checkbox" name="sinFactura" value="1" defaultChecked={sp.sinFactura === '1'} />
          Facturas sueltas
        </label>
        <Button type="submit" size="sm" variant="outline" className="h-9">
          Filtrar
        </Button>
      </form>

      <DocumentGrid docs={docs} />
    </div>
  )
}
