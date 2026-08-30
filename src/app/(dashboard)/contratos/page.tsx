import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { listContracts } from '@/lib/services/contracts'
import { Badge } from '@/components/ui/badge'
import { CONTRACT_STATUS_LABEL } from '@/domain/labels'
import { formatCurrency, formatDate } from '@/lib/utils'
import { AlertTriangle, FileText, FileSignature } from 'lucide-react'
import type { ContractStatus } from '@prisma/client'

interface Props {
  searchParams: Promise<{ status?: string }>
}

export default async function ContratosPage({ searchParams }: Props) {
  await requireCan('contracts:read')
  const { status } = await searchParams
  const contratos = await listContracts({ status: (status as ContractStatus | undefined) || undefined })

  const sinDoc = contratos.filter((c) => c.status === 'ACTIVE' && !c.hasDocument).length

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Contratos</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {contratos.length} contratos
          {sinDoc > 0 && ` · ${sinDoc} activo${sinDoc === 1 ? '' : 's'} sin PDF`}
        </p>
      </div>

      <form className="flex gap-2 text-sm" method="get">
        <select name="status" defaultValue={status ?? ''} className="h-9 rounded-md border border-input bg-transparent px-3">
          <option value="">Todos los estados</option>
          {(Object.entries(CONTRACT_STATUS_LABEL) as [string, string][]).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </form>

      {contratos.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FileSignature className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p className="font-medium">Sin contratos</p>
          <p className="text-sm mt-1">Se cargan desde la ficha de cada conductor</p>
        </div>
      ) : (
        <div className="space-y-2">
          {contratos.map((c) => (
            <div key={c.id} className="bg-background rounded-xl p-3.5 shadow-sm flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Link href={`/drivers/${c.driverId}`} className="font-medium hover:underline">
                    {c.conductor}
                  </Link>
                  <Badge variant="secondary" className="text-xs font-normal">
                    {CONTRACT_STATUS_LABEL[c.status]}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {c.vehicle ? `${c.vehicle.plate} · ` : ''}
                  {formatDate(c.startDate)}
                  {c.endDate ? ` → ${formatDate(c.endDate)}` : ''}
                  {' · '}
                  {formatCurrency(c.weeklyRate)}/sem
                </p>
              </div>
              {c.hasDocument && c.documentId ? (
                <Link
                  href={`/documentos/${c.documentId}`}
                  className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  <FileText className="h-3.5 w-3.5" /> PDF
                </Link>
              ) : (
                <span className="text-xs text-amber-700 inline-flex items-center gap-1 shrink-0">
                  <AlertTriangle className="h-3.5 w-3.5" /> sin PDF
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
