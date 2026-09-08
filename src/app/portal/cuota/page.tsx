import { requireSession } from '@/lib/auth/policy'
import { db } from '@/lib/db'
import { getCuotaStatus } from '@/lib/services/cuota-status'
import { CuotaSemaforo } from '@/components/portal/CuotaSemaforo'

export default async function PortalCuotaPage() {
  const session = await requireSession()

  const vehicle = session.user.driverId
    ? await db.vehicle.findFirst({
        where: { assignments: { some: { driverId: session.user.driverId, isCurrent: true } } },
        select: { id: true, plate: true, alias: true },
      })
    : null

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Mi cuota</h1>
        {vehicle && (
          <p className="text-sm text-muted-foreground mt-1">
            <span className="font-mono font-semibold">{vehicle.plate}</span> · {vehicle.alias}
          </p>
        )}
      </div>

      {vehicle ? (
        <CuotaSemaforo status={await getCuotaStatus(vehicle.id)} />
      ) : (
        <p className="text-sm text-muted-foreground text-center py-10">
          No tenés un vehículo asignado en este momento.
        </p>
      )}
    </div>
  )
}
