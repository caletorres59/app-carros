import { db } from '@/lib/db'
import { auth } from '@/lib/auth'
import { notFound } from 'next/navigation'
import { formatCurrency, formatDate, daysUntil } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ArrowLeft, Plus, Pencil, ExternalLink, ArrowDownCircle, ArrowUpCircle, Wrench, AlertTriangle, CheckCircle2 } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

const TYPE_CONFIG = {
  INCOME:      { icon: ArrowDownCircle, badge: 'bg-emerald-100 text-emerald-800', sign: '+', color: 'text-emerald-700' },
  EXPENSE:     { icon: ArrowUpCircle,   badge: 'bg-red-100 text-red-800',         sign: '-', color: 'text-red-700' },
  MAINTENANCE: { icon: Wrench,          badge: 'bg-blue-100 text-blue-800',       sign: '-', color: 'text-red-700' },
}

interface Props {
  params: Promise<{ plate: string }>
}

export default async function VehicleDetailPage({ params }: Props) {
  await auth()
  const { plate } = await params

  const vehicle = await db.vehicle.findUnique({
    where: { plate: decodeURIComponent(plate) },
    include: {
      transactions: {
        orderBy: { date: 'desc' },
        take: 20,
      },
    },
  })

  if (!vehicle) notFound()

  // Resumen financiero: últimos 30 días
  const since = new Date()
  since.setDate(since.getDate() - 30)

  const recent = vehicle.transactions.filter(t => t.date >= since)
  const income30  = recent.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0)
  const expense30 = recent.filter(t => t.type !== 'INCOME').reduce((s, t) => s + t.amount, 0)

  // Alertas de documentos
  const soatDays  = vehicle.soatExpiry  ? daysUntil(vehicle.soatExpiry)  : null
  const tecnoDays = vehicle.tecnoExpiry ? daysUntil(vehicle.tecnoExpiry) : null

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-6">

      {/* Volver */}
      <Link
        href="/vehicles"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Vehículos
      </Link>

      {/* Cabecera */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-2xl font-bold tracking-widest">{vehicle.plate}</h1>
            <Badge variant="secondary" className="text-sm">{vehicle.alias}</Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {vehicle.brand} {vehicle.model}{vehicle.year ? ` · ${vehicle.year}` : ''} · {vehicle.color}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/vehicles/${vehicle.plate}/edit`}>
            <Button size="sm" variant="outline" className="gap-1.5">
              <Pencil className="h-3.5 w-3.5" /> Editar
            </Button>
          </Link>
          <Link href={`/transactions/new?vehicleId=${vehicle.id}`}>
            <Button size="sm" className="gap-1.5">
              <Plus className="h-4 w-4" /> Nueva
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-background rounded-xl p-4 shadow-sm text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Kilometraje</p>
          <p className="font-bold text-base">
            {vehicle.currentKm ? `${vehicle.currentKm.toLocaleString('es-CO')}` : '—'}
          </p>
          {vehicle.currentKm && <p className="text-xs text-muted-foreground">km</p>}
        </div>
        <div className="bg-background rounded-xl p-4 shadow-sm text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Ingresos 30d</p>
          <p className="font-bold text-base text-emerald-700">{formatCurrency(income30)}</p>
        </div>
        <div className="bg-background rounded-xl p-4 shadow-sm text-center">
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Gastos 30d</p>
          <p className="font-bold text-base text-red-700">{formatCurrency(expense30)}</p>
        </div>
      </div>

      {/* Consultas externas */}
      <div className="bg-background rounded-xl p-4 shadow-sm space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">
          Consultar en portales oficiales
        </p>
        <div className="grid grid-cols-2 gap-2">
          <a
            href={`https://www.runt.gov.co/consultaVehiculos#/consultaPlaca/${vehicle.plate.replace('-', '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            RUNT — propietario y multas
          </a>
          <a
            href="https://www.fasecolda.com/fasecolda/soat/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            FASECOLDA — SOAT vigente
          </a>
          <a
            href="https://www.simit.org.co/consultas/placas"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            SIMIT — multas de tránsito
          </a>
          <a
            href="https://www.mintransporte.gov.co"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            MinTransporte
          </a>
        </div>
        <p className="text-xs text-muted-foreground pt-1">
          Placa: <span className="font-mono font-semibold">{vehicle.plate}</span>
          {' '}· Después de consultar, actualiza las fechas con el botón Editar.
        </p>
      </div>

      {/* Alertas de documentos */}
      {(soatDays !== null || tecnoDays !== null) && (
        <div className="space-y-2">
          {soatDays !== null && (
            <DocAlert label="SOAT" days={soatDays} />
          )}
          {tecnoDays !== null && (
            <DocAlert label="Tecnomecánica" days={tecnoDays} />
          )}
        </div>
      )}

      {/* Transacciones recientes */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Transacciones recientes
          </h2>
          <Link
            href={`/transactions?vehicleId=${vehicle.id}`}
            className="text-xs text-primary hover:underline"
          >
            Ver todas
          </Link>
        </div>

        {vehicle.transactions.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground text-sm">
            Sin transacciones registradas
          </div>
        ) : (
          <div className="space-y-2">
            {vehicle.transactions.map(t => {
              const config = TYPE_CONFIG[t.type as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.EXPENSE
              const Icon = config.icon
              return (
                <div
                  key={t.id}
                  className="flex items-center gap-3 bg-background rounded-xl p-3.5 shadow-sm"
                >
                  <div className={cn('p-1.5 rounded-lg shrink-0', config.badge)}>
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {t.subtype || t.type}
                    </p>
                    {t.notes && (
                      <p className="text-xs text-muted-foreground truncate">{t.notes}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className={cn('font-semibold text-sm', config.color)}>
                      {config.sign}{formatCurrency(t.amount)}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDate(t.date)}</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

    </div>
  )
}

function DocAlert({ label, days }: { label: string; days: number }) {
  const expired = days < 0
  const urgent  = days >= 0 && days <= 30

  if (!expired && !urgent) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground bg-background rounded-xl px-4 py-3 shadow-sm">
        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
        <span>{label} vigente · vence en {days} días</span>
      </div>
    )
  }

  return (
    <div className={cn(
      'flex items-center gap-2 text-sm rounded-xl px-4 py-3',
      expired ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-800'
    )}>
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>
        {expired
          ? `${label} vencido hace ${Math.abs(days)} días`
          : `${label} vence en ${days} días`}
      </span>
    </div>
  )
}
