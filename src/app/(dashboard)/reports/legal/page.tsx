import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { getLegalReport } from '@/lib/services/reports'
import { formatDate } from '@/lib/utils'
import { ArrowLeft, AlertTriangle, CheckCircle2 } from 'lucide-react'

const ESTADO_STYLE: Record<string, string> = {
  vencida: 'bg-red-50 text-red-800 border-l-red-400',
  critica: 'bg-red-50 text-red-800 border-l-red-400',
  proxima: 'bg-amber-50 text-amber-800 border-l-amber-400',
  vigente: 'bg-background border-l-emerald-300',
}

export default async function ReporteLegalPage() {
  await requireCan('reports:read')
  const r = await getLegalReport()

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-8">
      <div>
        <Link href="/reports" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Reportes
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight mt-2">Legal</h1>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-red-50 rounded-xl p-4 text-center">
          <p className="text-xs text-red-700 uppercase">Vencidas</p>
          <p className="text-2xl font-bold text-red-800">{r.resumen.vencidas}</p>
        </div>
        <div className="bg-red-50 rounded-xl p-4 text-center">
          <p className="text-xs text-red-700 uppercase">Críticas (≤7d)</p>
          <p className="text-2xl font-bold text-red-800">{r.resumen.criticas}</p>
        </div>
        <div className="bg-amber-50 rounded-xl p-4 text-center">
          <p className="text-xs text-amber-700 uppercase">Próximas (≤30d)</p>
          <p className="text-2xl font-bold text-amber-800">{r.resumen.proximas}</p>
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">SOAT y tecnomecánica</h2>
        {r.documentos.map((d, i) => (
          <div key={i} className={`rounded-xl p-3.5 shadow-sm border-l-4 text-sm flex items-center justify-between ${ESTADO_STYLE[d.estado]}`}>
            <span>
              <span className="font-mono font-semibold">{d.plate}</span> · {d.tipo}
            </span>
            <span className="text-xs">
              {d.dias < 0 ? `vencido hace ${-d.dias} d` : `vence en ${d.dias} d`} · {formatDate(d.expiry)}
            </span>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Contratos activos</h2>
        {r.contratos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin contratos activos.</p>
        ) : (
          r.contratos.map((c, i) => (
            <div key={i} className="bg-background rounded-xl p-3.5 shadow-sm text-sm flex items-center justify-between">
              <span>
                {c.conductor}
                {c.plate ? ` · ${c.plate}` : ''} · desde {formatDate(c.startDate)}
                {c.endDate ? ` hasta ${formatDate(c.endDate)}` : ''}
              </span>
              {c.sinDocumento ? (
                <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> sin PDF
                </span>
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              )}
            </div>
          ))
        )}
      </section>
    </div>
  )
}
