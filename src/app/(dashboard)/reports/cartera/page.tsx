import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { getCarteraHistorica, getAging, getCumplimientoConductor } from '@/lib/services/reports-cartera'
import { CategoryBars } from '@/components/reports/MiniCharts'
import { formatCurrency, formatDate } from '@/lib/utils'
import { ArrowLeft } from 'lucide-react'

export default async function ReporteCarteraPage() {
  await requireCan('reports:read')
  const [cartera, aging, cumplimiento] = await Promise.all([
    getCarteraHistorica(),
    getAging(),
    getCumplimientoConductor(),
  ])

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-8">
      <div>
        <Link href="/reports" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Reportes
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight mt-2">Cartera y cobro</h1>
      </div>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Antigüedad de lo pendiente</h2>
          <span className="text-sm font-bold text-red-700">{formatCurrency(cartera.total)}</span>
        </div>
        <div className="bg-background rounded-xl p-4 shadow-sm">
          <CategoryBars data={aging.map((b) => ({ label: b.label, value: b.monto }))} money />
        </div>
        <div className="grid grid-cols-4 gap-2">
          {aging.map((b) => (
            <div key={b.label} className="bg-background rounded-lg p-2.5 shadow-sm text-center">
              <p className="text-[10px] text-muted-foreground uppercase">{b.label}</p>
              <p className="text-sm font-bold">{formatCurrency(b.monto)}</p>
              <p className="text-[10px] text-muted-foreground">{b.semanas} sem.</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Cumplimiento por conductor</h2>
        <div className="space-y-2">
          {cumplimiento.map((c) => (
            <div key={c.plate} className="bg-background rounded-xl p-3.5 shadow-sm flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{c.conductor ?? 'Sin conductor'}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono">{c.plate}</span> · {c.semanasCompletas}/{c.semanasTotal} semanas completas
                  {c.atrasoPromedio > 0 && ` · atraso prom. ${c.atrasoPromedio} d`}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className={`text-lg font-bold ${c.pct >= 80 ? 'text-emerald-700' : c.pct >= 50 ? 'text-amber-700' : 'text-red-700'}`}>
                  {c.pct}%
                </p>
                {c.semanasConDeuda > 0 && (
                  <p className="text-xs text-red-600">{c.semanasConDeuda} con deuda</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Semanas sin saldar por carro</h2>
        {cartera.carros.length === 0 ? (
          <p className="text-sm text-muted-foreground">Toda la cartera vigente está al día.</p>
        ) : (
          cartera.carros.map((c) => (
            <details key={c.plate} className="bg-background rounded-xl p-3.5 shadow-sm">
              <summary className="flex items-center justify-between cursor-pointer text-sm">
                <span>
                  <span className="font-mono font-semibold">{c.plate}</span> · {c.conductor ?? 'Sin conductor'} ·{' '}
                  {c.semanas.length} semanas
                </span>
                <span className="font-bold text-red-700">{formatCurrency(c.saldo)}</span>
              </summary>
              <ul className="mt-2 space-y-1 text-xs">
                {c.semanas.map((w) => (
                  <li key={+w.weekStart} className="flex justify-between text-muted-foreground">
                    <span>semana del {formatDate(w.weekStart)}</span>
                    <span>
                      falta {formatCurrency(w.falta)} de {formatCurrency(w.amountDue)}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          ))
        )}
      </section>
    </div>
  )
}
