import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { getNovedadesReport } from '@/lib/services/reports'
import { CategoryBars, TrendLine } from '@/components/reports/MiniCharts'
import { ArrowLeft } from 'lucide-react'

export default async function ReporteNovedadesPage() {
  await requireCan('reports:read')
  const r = await getNovedadesReport()

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-8">
      <div>
        <Link href="/reports" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Reportes
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight mt-2">Novedades</h1>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ['Total', r.total],
          ['Abiertas', r.porEstado.ABIERTA ?? 0],
          ['En revisión', r.porEstado.EN_REVISION ?? 0],
          ['Resueltas', r.porEstado.RESUELTA ?? 0],
        ].map(([label, n]) => (
          <div key={label} className="bg-background rounded-xl p-4 shadow-sm text-center">
            <p className="text-xs text-muted-foreground uppercase">{label}</p>
            <p className="text-2xl font-bold">{n}</p>
          </div>
        ))}
      </div>

      {r.tiempoPromedioDias !== null && (
        <p className="text-sm text-muted-foreground">
          Tiempo promedio de resolución: <span className="font-semibold text-foreground">{r.tiempoPromedioDias} días</span>
        </p>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Tendencia mensual</h2>
        <div className="bg-background rounded-xl p-4 shadow-sm">
          <TrendLine data={r.tendencia.map((t) => ({ label: t.mes, value: t.n }))} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Por categoría</h2>
        <div className="bg-background rounded-xl p-4 shadow-sm">
          <CategoryBars data={r.porCategoria.map((c) => ({ label: c.cat, value: c.n }))} />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Por vehículo</h2>
        {r.porVehiculo.map((v) => (
          <div key={v.plate} className="bg-background rounded-xl p-3 shadow-sm text-sm flex justify-between">
            <span className="font-mono">{v.plate}</span>
            <span className="font-semibold">{v.n}</span>
          </div>
        ))}
      </section>
    </div>
  )
}
