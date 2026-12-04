import { auth } from '@/lib/auth'
import { getDashboard } from '@/lib/services/dashboard'
import { getFeed } from '@/lib/services/feed'
import { formatCurrency, formatDate } from '@/lib/utils'
import { TX_KIND_LABEL } from '@/domain/labels'
import {
  Car, CalendarDays, TrendingUp, TrendingDown, AlertCircle, Plus, HandCoins, ArrowUpCircle,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LiveFeed } from '@/components/dashboard/LiveFeed'
import Link from 'next/link'

export default async function DashboardPage() {
  const session = await auth()
  const isOwner = session?.user?.role === 'OWNER'
  const firstName = session?.user?.name?.split(' ')[0]

  const [d, feed] = await Promise.all([
    getDashboard(session?.user?.id, session?.user?.role),
    getFeed(30),
  ])

  const incomeDelta = d.incomeMonth - d.incomePrevMonth

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Hola, {firstName}</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {new Date().toLocaleDateString('es-CO', {
              weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
              timeZone: 'America/Bogota',
            })}
          </p>
        </div>
        <Link href="/pagos/nuevo">
          <Button size="sm" className="gap-1.5">
            <Plus className="h-4 w-4" /> Registrar pago
          </Button>
        </Link>
      </div>

      {/* Alertas */}
      {d.alertas.length > 0 && (
        <div className="space-y-2">
          {d.alertas.map((a, i) => (
            <Link key={i} href={a.href}>
              <Card className="border-0 shadow-sm bg-amber-50 border-l-4 border-l-amber-400 hover:shadow-md transition-shadow">
                <CardContent className="py-3 px-4 flex items-center gap-3">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                  <p className="text-sm font-medium text-amber-900">{a.texto}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Métricas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Metric label="Vehículos" value={String(d.activeVehicles.length)} hint="activos" icon={Car} tint="blue" />
        <Metric
          label="Por cobrar"
          value={formatCurrency(d.porCobrarSemana)}
          hint={d.carrosEnMora === 0 ? 'semana al día' : `${d.carrosEnMora} sin pagar`}
          icon={HandCoins}
          tint="amber"
        />
        <Metric label="Días" value={String(d.workedThisMonth)} hint="trabajados (mes)" icon={CalendarDays} tint="green" />
        {isOwner && (
          <Metric
            label="Ingresos"
            value={formatCurrency(d.incomeMonth)}
            hint={
              d.incomePrevMonth === 0
                ? 'este mes'
                : `${incomeDelta >= 0 ? '+' : ''}${formatCurrency(incomeDelta)} vs mes anterior`
            }
            icon={incomeDelta >= 0 ? TrendingUp : TrendingDown}
            tint="emerald"
          />
        )}
      </div>

      {/* Feed en vivo */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
          Últimos movimientos
        </h2>
        <LiveFeed initial={feed} />
      </div>

      {/* OWNER: ingresos por carro */}
      {isOwner && d.ingresosPorCarro.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
            Ingresos por carro (mes)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {d.ingresosPorCarro.map((v) => (
              <Card key={v.plate} className="border-0 shadow-sm">
                <CardContent className="py-3 px-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-sm font-semibold">{v.plate}</span>
                    <Badge variant="secondary" className="text-xs font-normal">{v.alias}</Badge>
                  </div>
                  <p className="text-lg font-bold text-emerald-700">{formatCurrency(v.monto)}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ADMIN: accesos rápidos + mis últimos registros */}
      {!isOwner && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <Link href="/pagos/nuevo" className="flex-1">
              <Button variant="outline" className="w-full gap-1.5">
                <HandCoins className="h-4 w-4" /> Registrar pago
              </Button>
            </Link>
            <Link href="/transactions/new" className="flex-1">
              <Button variant="outline" className="w-full gap-1.5">
                <ArrowUpCircle className="h-4 w-4" /> Registrar gasto
              </Button>
            </Link>
          </div>
          {d.misUltimos.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                Mis últimos registros
              </h2>
              <div className="space-y-1.5">
                {d.misUltimos.map((t) => (
                  <div key={t.id} className="flex items-center justify-between bg-background rounded-lg px-3 py-2 shadow-sm text-sm">
                    <span>
                      <span className="font-mono font-semibold">{t.plate}</span>
                      <span className="text-muted-foreground"> · {TX_KIND_LABEL[t.kind]}</span>
                    </span>
                    <span className="text-muted-foreground">
                      {formatCurrency(t.amount)} · {formatDate(t.date)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Deuda histórica (link discreto) */}
      {d.vehiculosConDeuda > 0 && (
        <Link href="/desfases" className="block text-xs text-muted-foreground hover:text-foreground">
          Ver desfases históricos ({formatCurrency(d.totalSaldo)} acumulado sin depurar) →
        </Link>
      )}
    </div>
  )
}

function Metric({
  label, value, hint, icon: Icon, tint,
}: {
  label: string
  value: string
  hint: string
  icon: typeof Car
  tint: 'blue' | 'amber' | 'green' | 'emerald'
}) {
  const tints = {
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
    green: 'bg-green-50 text-green-600',
    emerald: 'bg-emerald-50 text-emerald-600',
  }
  return (
    <Card className="border-0 shadow-sm">
      <CardContent className="pt-5 pb-4 px-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
          <div className={`p-1.5 rounded-md ${tints[tint]}`}>
            <Icon className="h-3.5 w-3.5" />
          </div>
        </div>
        <p className="text-2xl font-bold tracking-tight">{value}</p>
        <p className="text-xs text-muted-foreground mt-1">{hint}</p>
      </CardContent>
    </Card>
  )
}
