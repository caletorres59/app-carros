import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import { DOC_KIND_LABEL } from '@/domain/labels'
import { FileText, Link2 } from 'lucide-react'
import type { DocKind } from '@prisma/client'

interface DocRow {
  id: string
  kind: DocKind
  title: string
  isImage: boolean
  date: Date
  vehicle: { plate: string; alias: string } | null
  driver: string | null
  vendorName: string | null
  amount: number | null
  links: number
  url: string | null
}

export function DocumentGrid({ docs }: { docs: DocRow[] }) {
  if (docs.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <FileText className="h-10 w-10 mx-auto mb-3 opacity-20" />
        <p className="font-medium">Sin documentos</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {docs.map((d) => (
        <Link
          key={d.id}
          href={`/documentos/${d.id}`}
          className="bg-background rounded-xl shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col"
        >
          <div className="aspect-[4/3] bg-muted/40 flex items-center justify-center overflow-hidden">
            {d.isImage && d.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={d.url} alt={d.title} className="w-full h-full object-cover" />
            ) : (
              <FileText className="h-8 w-8 text-muted-foreground/50" />
            )}
          </div>
          <div className="p-3 flex-1 flex flex-col gap-1">
            <p className="text-sm font-medium leading-tight line-clamp-2">{d.title}</p>
            <Badge variant="secondary" className="text-[10px] font-normal w-fit">
              {DOC_KIND_LABEL[d.kind]}
            </Badge>
            <p className="text-xs text-muted-foreground mt-auto">
              {d.vehicle ? `${d.vehicle.plate} · ` : ''}
              {formatDate(d.date)}
            </p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {d.amount ? <span>{formatCurrency(d.amount)}</span> : null}
              {d.links > 0 && (
                <span className="inline-flex items-center gap-0.5">
                  <Link2 className="h-3 w-3" /> {d.links}
                </span>
              )}
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}
