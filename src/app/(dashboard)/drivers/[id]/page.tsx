import { requireCan } from '@/lib/auth/policy'
import { getDriver } from '@/lib/services/drivers'
import { notFound } from 'next/navigation'
import { DRIVER_STATUS_LABEL, CONTRACT_STATUS_LABEL } from '@/domain/labels'
import { formatCurrency, formatDate } from '@/lib/utils'
import { CreateAccessForm } from '@/components/drivers/CreateAccessForm'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ArrowLeft, CheckCircle2, FileSignature, AlertTriangle } from 'lucide-react'
import Link from 'next/link'

interface Props {
  params: Promise<{ id: string }>
}

export default async function DriverDetailPage({ params }: Props) {
  await requireCan('drivers:read')
  const { id } = await params
  const driver = await getDriver(id)
  if (!driver) notFound()

  const current = driver.assignments.find((a) => a.isCurrent)
  const activeContract = driver.contracts.find((c) => c.status === 'ACTIVE') ?? driver.contracts[0] ?? null
  const suggestedEmail = `${driver.firstName}.${driver.lastName}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z.]/g, '') + '@flota.local'

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-6">
      <Link href="/drivers" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Conductores
      </Link>

      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {driver.firstName} {driver.lastName}
          </h1>
          <Badge variant="secondary" className="text-sm">{DRIVER_STATUS_LABEL[driver.status]}</Badge>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          {driver.phone ?? 'Sin teléfono'}
          {driver.docNumber ? ` · ${driver.docType ?? 'CC'} ${driver.docNumber}` : ''}
        </p>
      </div>

      <section className="bg-background rounded-xl p-4 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">Vehículo actual</h2>
        {current ? (
          <p className="text-sm">
            <span className="font-mono font-semibold tracking-widest">{current.vehicle.plate}</span> · {current.vehicle.alias}
            {' · '}cuota {formatCurrency(current.weeklyRate)}/sem
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Sin vehículo asignado</p>
        )}
      </section>

      <section className="bg-background rounded-xl p-4 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">Acceso a la app</h2>
        {driver.user ? (
          <div className="text-sm space-y-1">
            <p className="flex items-center gap-1.5 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Tiene cuenta
            </p>
            <p className="text-muted-foreground">
              Email: <span className="font-mono">{driver.user.email}</span>
            </p>
            <p className="text-muted-foreground">
              {driver.user.lastLoginAt ? `Último ingreso: ${formatDate(driver.user.lastLoginAt)}` : 'Nunca ha ingresado'}
              {driver.user.mustChangePassword ? ' · pendiente de cambiar contraseña' : ''}
            </p>
          </div>
        ) : (
          <CreateAccessForm driverId={driver.id} suggestedEmail={suggestedEmail} />
        )}
      </section>

      <section className="bg-background rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Contrato</h2>
          <Link href={`/drivers/${driver.id}/contrato/nuevo`}>
            <Button size="sm" variant="outline" className="gap-1.5 h-7 text-xs">
              <FileSignature className="h-3.5 w-3.5" /> {activeContract ? 'Nuevo' : 'Cargar contrato'}
            </Button>
          </Link>
        </div>
        {activeContract ? (
          <div className="text-sm space-y-1">
            <p>
              <Badge variant="secondary" className="text-xs font-normal mr-2">
                {CONTRACT_STATUS_LABEL[activeContract.status]}
              </Badge>
              {formatDate(activeContract.startDate)}
              {activeContract.endDate ? ` → ${formatDate(activeContract.endDate)}` : ' → sin fin'}
              {' · '}
              {formatCurrency(activeContract.weeklyRate)}/sem
            </p>
            {activeContract.documentId === null && (
              <p className="flex items-center gap-1.5 text-amber-700 text-xs">
                <AlertTriangle className="h-3.5 w-3.5" /> Sin PDF firmado adjunto
              </p>
            )}
            <Link href={`/contratos`} className="text-xs text-primary hover:underline">
              Ver todos los contratos
            </Link>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {driver.status === 'ACTIVE' ? 'Sin contrato cargado.' : 'Sin contrato.'}
          </p>
        )}
      </section>
    </div>
  )
}
