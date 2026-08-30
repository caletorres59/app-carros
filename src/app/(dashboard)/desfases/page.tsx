import { auth } from '@/lib/auth'
import { getDesfases } from '@/lib/services/desfases'
import { formatCurrency } from '@/lib/utils'
import { DesfaseTable } from '@/components/desfases/DesfaseTable'
import { CheckCircle2 } from 'lucide-react'

export default async function DesfasesPage() {
  await auth()
  const { totalSaldo, vehiculosConDeuda, filas } = await getDesfases()

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Desfases</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Lo que cada carro debe: cuotas semanales no saldadas.
        </p>
      </div>

      <div className={totalSaldo > 0 ? 'bg-red-50 rounded-xl p-5' : 'bg-emerald-50 rounded-xl p-5'}>
        <p className={totalSaldo > 0 ? 'text-xs font-medium text-red-700 uppercase tracking-wide' : 'text-xs font-medium text-emerald-700 uppercase tracking-wide'}>
          Deuda total de la flota
        </p>
        <p className={totalSaldo > 0 ? 'text-3xl font-bold text-red-800 mt-1' : 'text-3xl font-bold text-emerald-800 mt-1'}>
          {formatCurrency(totalSaldo)}
        </p>
        <p className={totalSaldo > 0 ? 'text-xs text-red-700 mt-1' : 'text-xs text-emerald-700 mt-1'}>
          {vehiculosConDeuda === 0
            ? 'Todos los carros al día'
            : `${vehiculosConDeuda} carro${vehiculosConDeuda === 1 ? '' : 's'} con saldo pendiente`}
        </p>
      </div>

      {filas.every((f) => f.saldo === 0 && f.pendientesPorConfirmar === 0 && f.semanasSinRegistro === 0) ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground bg-background rounded-xl px-4 py-6 shadow-sm justify-center">
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          Sin desfases: todos los carros están al día.
        </div>
      ) : (
        <DesfaseTable filas={filas} />
      )}

      <p className="text-xs text-muted-foreground">
        El saldo se calcula sobre lo registrado. Las semanas con monto provisional
        (importadas de WhatsApp) pueden cambiarlo — revisá los movimientos
        &ldquo;por confirmar&rdquo; en el detalle de cada carro.
      </p>
    </div>
  )
}
