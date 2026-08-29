import { db } from '@/lib/db'
import { auth } from '@/lib/auth'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Plus, ArrowDownCircle, ArrowUpCircle, Wrench } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

const TYPE_CONFIG = {
  INCOME:      { label: 'Ingreso',      icon: ArrowDownCircle, badge: 'bg-emerald-100 text-emerald-800' },
  EXPENSE:     { label: 'Gasto',         icon: ArrowUpCircle,   badge: 'bg-red-100 text-red-800' },
  MAINTENANCE: { label: 'Mantenimiento', icon: Wrench,          badge: 'bg-blue-100 text-blue-800' },
}

export default async function TransactionsPage() {
  await auth()

  const transactions = await db.transaction.findMany({
    include: { vehicle: { select: { plate: true, alias: true } } },
    orderBy: { date: 'desc' },
    take: 100,
  })

  const totalIncome  = transactions.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0)
  const totalExpense = transactions.filter(t => t.type !== 'INCOME').reduce((s, t) => s + t.amount, 0)

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Transacciones</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {transactions.length} registros
          </p>
        </div>
        <Link href="/transactions/new">
          <Button size="sm" className="gap-1.5">
            <Plus className="h-4 w-4" /> Nueva
          </Button>
        </Link>
      </div>

      {/* Resumen rápido */}
      {transactions.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-emerald-50 rounded-xl p-4">
            <p className="text-xs font-medium text-emerald-700 uppercase tracking-wide mb-1">Ingresos</p>
            <p className="text-xl font-bold text-emerald-800">{formatCurrency(totalIncome)}</p>
          </div>
          <div className="bg-red-50 rounded-xl p-4">
            <p className="text-xs font-medium text-red-700 uppercase tracking-wide mb-1">Gastos</p>
            <p className="text-xl font-bold text-red-800">{formatCurrency(totalExpense)}</p>
          </div>
        </div>
      )}

      {/* Lista */}
      {transactions.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <ArrowDownCircle className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p className="font-medium">Sin transacciones</p>
          <p className="text-sm mt-1">Registra el primer ingreso o gasto</p>
          <Link href="/transactions/new" className="mt-4 inline-block">
            <Button size="sm" variant="outline">Registrar ahora</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {transactions.map(t => {
            const config = TYPE_CONFIG[t.type as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.EXPENSE
            const Icon = config.icon
            return (
              <div
                key={t.id}
                className="flex items-center gap-3 bg-background rounded-xl p-4 shadow-sm border-0"
              >
                <div className={cn('p-2 rounded-lg shrink-0', config.badge)}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold">
                      {t.vehicle.plate}
                    </span>
                    <Badge variant="secondary" className="text-xs font-normal">
                      {t.vehicle.alias}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    {t.subtype || config.label}
                    {t.notes ? ` · ${t.notes}` : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className={cn(
                    'font-semibold text-sm',
                    t.type === 'INCOME' ? 'text-emerald-700' : 'text-red-700'
                  )}>
                    {t.type === 'INCOME' ? '+' : '-'}{formatCurrency(t.amount)}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatDate(t.date)}</p>
                  {t.pendingAmount > 0 && (
                    <p className="text-xs text-amber-600 font-medium">
                      Pendiente {formatCurrency(t.pendingAmount)}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
