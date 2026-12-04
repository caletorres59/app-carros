import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { getMaintenanceReport } from '@/lib/services/reports'
import { CategoryBars } from '@/components/reports/MiniCharts'
import { formatCurrency, formatDate } from '@/lib/utils'
import { ArrowLeft, FileText } from 'lucide-react'

export default async function ReporteMantenimientoPage() {
  await requireCan('reports:read')
  const r = await getMaintenanceReport()

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-8">
      <div>
        <Link href="/reports" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Reportes
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight mt-2">Mantenimiento</h1>
        <p className="text-sm text-muted-foreground mt-1">Total histórico: {formatCurrency(r.total)}</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Gasto por categoría</h2>
        <div className="bg-background rounded-xl p-4 shadow-sm">
          <CategoryBars data={r.categoriasBar.map((c) => ({ label: c.cat, value: c.monto }))} money />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Por vehículo</h2>
        {r.porVehiculo.map((v) => (
          <div key={v.plate} className="bg-background rounded-xl p-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">
                <span className="font-mono">{v.plate}</span> · {v.alias}
              </span>
              <span className="text-sm font-bold text-red-700">{formatCurrency(v.total)}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {v.intervenciones} intervenciones · {v.categorias.map((c) => `${c.cat} ${formatCurrency(c.monto)}`).join(' · ')}
            </p>
          </div>
        ))}
      </section>

      {r.proximos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Próximos servicios</h2>
          {r.proximos.map((p, i) => (
            <div key={i} className="bg-background rounded-xl p-3 shadow-sm text-sm flex justify-between">
              <span>
                <span className="font-mono">{p.plate}</span> · {p.category}
              </span>
              <span className="text-muted-foreground text-xs">
                {p.faltanKm !== null && `faltan ${p.faltanKm.toLocaleString('es-CO')} km`}
                {p.diasParaFecha !== null && ` · ${p.diasParaFecha} días`}
              </span>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Historial</h2>
        {r.historial.slice(0, 40).map((m) => (
          <div key={m.id} className="bg-background rounded-xl p-3 shadow-sm text-sm flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <p className="truncate">
                <span className="font-mono">{m.plate}</span> · {m.category}
                {m.vendorName ? ` · ${m.vendorName}` : ''}
              </p>
              <p className="text-xs text-muted-foreground truncate">{m.description}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-semibold text-red-700">{formatCurrency(m.cost)}</p>
              <p className="text-xs text-muted-foreground">{formatDate(m.date)}</p>
            </div>
            {m.docId && (
              <Link href={`/documentos/${m.docId}`} className="text-blue-600 shrink-0" title="Ver factura">
                <FileText className="h-4 w-4" />
              </Link>
            )}
          </div>
        ))}
      </section>
    </div>
  )
}
