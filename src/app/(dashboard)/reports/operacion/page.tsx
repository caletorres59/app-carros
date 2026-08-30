import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { getOperationReport } from '@/lib/services/worked-days'
import { StackedBars } from '@/components/reports/MiniCharts'
import { formatCurrency } from '@/lib/utils'
import { ArrowLeft } from 'lucide-react'

export default async function ReporteOperacionPage() {
  await requireCan('reports:read')
  const rows = await getOperationReport(6)

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-8">
      <div>
        <Link href="/reports" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Reportes
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight mt-2">Operación</h1>
        <p className="text-sm text-muted-foreground mt-1">Últimos 6 meses · según lo marcado en Días trabajados</p>
      </div>

      {rows.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <p className="font-medium">Sin días marcados todavía</p>
          <Link href="/worked-days" className="text-sm text-primary hover:underline mt-1 inline-block">
            Ir a Días trabajados
          </Link>
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Días por carro</h2>
            <div className="bg-background rounded-xl p-4 shadow-sm">
              <StackedBars
                data={rows.map((r) => ({
                  label: r.plate,
                  Trabajó: r.worked,
                  'No trabajó': r.notWorked,
                  Taller: r.workshop,
                  Festivo: r.holiday,
                }))}
                keys={[
                  { key: 'Trabajó', name: 'Trabajó', color: '#10b981' },
                  { key: 'No trabajó', name: 'No trabajó', color: '#f43f5e' },
                  { key: 'Taller', name: 'Taller', color: '#3b82f6' },
                  { key: 'Festivo', name: 'Festivo', color: '#f59e0b' },
                ]}
              />
            </div>
          </section>

          <section className="space-y-2">
            {rows.map((r) => (
              <div key={r.plate} className="bg-background rounded-xl p-3.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    <span className="font-mono">{r.plate}</span> · {r.alias}
                  </span>
                  <span className="text-sm font-bold">
                    {r.disponibilidad !== null ? `${r.disponibilidad}% operativo` : '—'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {r.worked} trabajó · {r.notWorked} no · {r.workshop} taller · {r.holiday} festivo
                  {r.ajustes < 0 && ` · impacto en cuota ${formatCurrency(r.ajustes)}`}
                </p>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  )
}
