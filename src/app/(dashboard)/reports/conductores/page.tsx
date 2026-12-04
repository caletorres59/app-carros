import Link from 'next/link'
import { requireCan } from '@/lib/auth/policy'
import { getDriverScorecards } from '@/lib/services/reports'
import { ArrowLeft } from 'lucide-react'

export default async function ReporteConductoresPage() {
  await requireCan('reports:read')
  const cards = await getDriverScorecards()

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <Link href="/reports" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Reportes
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight mt-2">Conductores — scorecard</h1>
      </div>

      <div className="space-y-3">
        {cards.map((c) => (
          <div key={c.plate} className="bg-background rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-sm font-semibold">{c.conductor}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono">{c.plate}</span> · {c.alias} · {c.semanasEnFlota} semanas en la flota
                </p>
              </div>
              <p className={`text-2xl font-bold ${c.cumplimientoPct >= 80 ? 'text-emerald-700' : c.cumplimientoPct >= 50 ? 'text-amber-700' : 'text-red-700'}`}>
                {c.cumplimientoPct}%
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-muted/40 rounded-lg p-2">
                <p className="text-[10px] text-muted-foreground uppercase">Sem. con deuda</p>
                <p className="text-sm font-bold">{c.semanasConDeuda}</p>
              </div>
              <div className="bg-muted/40 rounded-lg p-2">
                <p className="text-[10px] text-muted-foreground uppercase">Novedades</p>
                <p className="text-sm font-bold">{c.novedades}</p>
              </div>
              <div className="bg-muted/40 rounded-lg p-2">
                <p className="text-[10px] text-muted-foreground uppercase">Días trab. mes</p>
                <p className="text-sm font-bold">{c.diasTrabajadosMes}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
