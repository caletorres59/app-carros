import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { getReporteSemanal } from '@/lib/services/reports-semanal'
import { ReporteSemanalTable } from '@/components/reports/ReporteSemanalTable'
import { ArrowLeft, Download } from 'lucide-react'

interface Props {
  searchParams: Promise<{ full?: string }>
}

export default async function ReporteSemanasPage({ searchParams }: Props) {
  await requireCan('reports:read')
  const { full } = await searchParams
  const esFull = full === '1'
  const data = await getReporteSemanal({ full: esFull })

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <Link
          href="/reports"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Reportes
        </Link>
        <div className="flex items-start justify-between mt-2">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Semana a semana</h1>
            <p className="text-xs text-muted-foreground mt-1">
              Cuota cobrada y debida por carro, semana por semana. Las semanas sin registro se muestran en $0.
            </p>
          </div>
          <a
            href={`/api/reports/semanas/csv${esFull ? '?full=1' : ''}`}
            className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline shrink-0"
          >
            <Download className="h-4 w-4" /> CSV
          </a>
        </div>
      </div>

      <ReporteSemanalTable data={data} full={esFull} />
    </div>
  )
}
