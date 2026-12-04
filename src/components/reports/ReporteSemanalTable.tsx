import Link from 'next/link'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import type { ReporteSemanal } from '@/lib/services/reports-semanal'

export function ReporteSemanalTable({ data, full }: { data: ReporteSemanal; full: boolean }) {
  if (data.filas.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-8">Todavía no hay cuotas registradas.</p>
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border bg-background">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b bg-muted/40">
              <th className="text-left font-medium px-3 py-2 sticky left-0 bg-muted/40 z-10">Semana</th>
              {data.vehicles.map((v) => (
                <th key={v.plate} className="text-right font-medium px-3 py-2 whitespace-nowrap">
                  {v.alias}
                  <span className="block font-normal text-[10px] text-muted-foreground font-mono">{v.plate}</span>
                </th>
              ))}
              <th className="text-right font-medium px-3 py-2">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.filas.map((fila) => (
              <tr
                key={fila.iso}
                className={cn('border-b last:border-0', fila.sinDatos && 'bg-muted/30 text-muted-foreground')}
              >
                <td className="px-3 py-2 whitespace-nowrap sticky left-0 bg-background z-10">
                  {formatDate(fila.weekStart)}
                </td>
                {fila.sinDatos ? (
                  <td className="px-3 py-2 text-muted-foreground italic" colSpan={data.vehicles.length}>
                    Sin datos esta semana
                  </td>
                ) : (
                  fila.celdas.map((celda, i) => (
                    <td key={i} className="px-3 py-2 text-right whitespace-nowrap">
                      {celda === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <>
                          {celda.falta <= 0 ? (
                            <span className="text-emerald-700">{formatCurrency(celda.amountPaid)}</span>
                          ) : celda.amountPaid > 0 ? (
                            <span className="text-amber-700">
                              {formatCurrency(celda.amountPaid)} / {formatCurrency(celda.amountDue)}
                            </span>
                          ) : (
                            <span className="text-red-700">debe {formatCurrency(celda.falta)}</span>
                          )}
                          {celda.descuentos.length > 0 && (
                            <span
                              className="block text-[10px] font-normal text-muted-foreground"
                              title={celda.descuentos.map((d) => `${d.concepto} ${formatCurrency(d.monto)}`).join(' · ')}
                            >
                              {celda.descuentos.map((d) => `−${formatCurrency(d.monto)} ${d.concepto}`).join(' · ')}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                  ))
                )}
                <td className={cn('px-3 py-2 text-right font-semibold', fila.sinDatos && 'font-normal')}>
                  {formatCurrency(fila.totalPagado)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Recaudado en el rango: <span className="font-semibold text-foreground">{formatCurrency(data.totalPagado)}</span>
        </span>
        {full ? (
          <Link href="/reports/semanas" className="text-primary hover:underline">
            Ver solo lo reciente
          </Link>
        ) : data.semanasOcultas > 0 ? (
          <Link href="/reports/semanas?full=1" className="text-primary hover:underline">
            Ver todo el historial ({data.semanasOcultas} semanas más)
          </Link>
        ) : null}
      </div>
    </div>
  )
}
