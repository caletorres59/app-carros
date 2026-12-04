import { requireCan, can } from '@/lib/auth/policy'
import { listPendingApprovals } from '@/lib/services/approvals'
import { ApprovalList } from '@/components/aprobaciones/ApprovalList'

export default async function AprobacionesPage() {
  const session = await requireCan('approvals:read')
  const puedeDecidir = can(session, 'approvals:decide')
  const filas = await listPendingApprovals()

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Aprobaciones</h1>
        <p className="text-xs text-muted-foreground mt-1">
          {puedeDecidir
            ? 'Descuentos a la cuota que registró la administradora y esperan tu visto bueno.'
            : 'Descuentos a la cuota que registraste y esperan la aprobación del dueño.'}
          {filas.length > 0 && ` · ${filas.length} pendiente${filas.length === 1 ? '' : 's'}`}
        </p>
      </div>

      <ApprovalList filas={filas} puedeDecidir={puedeDecidir} />
    </div>
  )
}
