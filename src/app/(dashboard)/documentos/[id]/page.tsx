import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireCan } from '@/lib/auth/policy'
import { getDocument } from '@/lib/services/documents'
import { listTransactions } from '@/lib/services/transactions'
import { DocumentActions } from '@/components/documentos/DocumentActions'
import { Badge } from '@/components/ui/badge'
import { DOC_KIND_LABEL } from '@/domain/labels'
import { formatCurrency, formatDate } from '@/lib/utils'
import { toCalendarISO } from '@/domain/date'
import { ArrowLeft, ExternalLink, FileText } from 'lucide-react'

interface Props {
  params: Promise<{ id: string }>
}

export default async function DocumentoDetailPage({ params }: Props) {
  await requireCan('documents:read')
  const { id } = await params
  const doc = await getDocument(id)
  if (!doc) notFound()

  const isInvoice = doc.kind === 'VENDOR_INVOICE'
  const unbilled =
    isInvoice && doc.vehicleId
      ? (await listTransactions({ vehicleId: doc.vehicleId, sinFactura: true, take: 50 })).map((t) => ({
          id: t.id,
          date: toCalendarISO(t.date),
          kind: t.kind,
          amount: t.amount,
          category: t.category,
        }))
      : []

  const links = doc.links.map((l) => ({
    id: l.transaction.id,
    date: toCalendarISO(l.transaction.date),
    kind: l.transaction.kind,
    amount: l.transaction.amount,
    category: l.transaction.category,
    plate: l.transaction.vehicle.plate,
  }))

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <Link
        href="/documentos"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Documentos
      </Link>

      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl font-semibold">{doc.title}</h1>
          <Badge variant="secondary" className="text-xs font-normal">
            {DOC_KIND_LABEL[doc.kind]}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          {doc.vehicle ? `${doc.vehicle.plate} · ${doc.vehicle.alias}` : ''}
          {doc.driver ? `${doc.vehicle ? ' · ' : ''}${doc.driver.firstName} ${doc.driver.lastName}` : ''}
          {doc.vendorName ? ` · ${doc.vendorName}` : ''}
          {doc.amount ? ` · ${formatCurrency(doc.amount)}` : ''}
          {' · '}
          {formatDate(doc.capturedAt ?? doc.issueDate ?? doc.createdAt)}
        </p>
      </div>

      {/* Visor */}
      <div className="bg-background rounded-xl shadow-sm overflow-hidden">
        {doc.url ? (
          doc.isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={doc.url} alt={doc.title} className="w-full max-h-[70vh] object-contain bg-muted/30" />
          ) : (
            <iframe src={doc.url} title={doc.title} className="w-full h-[70vh] bg-muted/30" />
          )
        ) : (
          <div className="p-10 text-center text-muted-foreground text-sm">
            <FileText className="h-8 w-8 mx-auto mb-2 opacity-40" />
            No se pudo cargar la vista previa.
          </div>
        )}
      </div>
      {doc.url && (
        <a
          href={doc.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Abrir en pestaña nueva
        </a>
      )}

      <DocumentActions
        docId={doc.id}
        isInvoice={isInvoice}
        hasVehicle={!!doc.vehicleId}
        links={links}
        unbilled={unbilled}
      />
    </div>
  )
}
