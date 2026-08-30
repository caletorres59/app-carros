import { requireSession } from '@/lib/auth/policy'
import { db } from '@/lib/db'
import { NovedadForm } from '@/components/novedades/NovedadForm'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export default async function NuevaNovedadPage() {
  const session = await requireSession()

  // El vehículo del conductor; si no tiene asignación, cualquiera activo.
  const mine = session.user.driverId
    ? await db.vehicle.findMany({
        where: { assignments: { some: { driverId: session.user.driverId, isCurrent: true } } },
        select: { id: true, plate: true, alias: true },
      })
    : []
  const vehicles =
    mine.length > 0
      ? mine
      : await db.vehicle.findMany({
          where: { status: 'ACTIVE' },
          orderBy: { alias: 'asc' },
          select: { id: true, plate: true, alias: true },
        })

  return (
    <div className="space-y-5">
      <Link href="/portal" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Volver
      </Link>
      <h1 className="text-xl font-semibold">Reportar novedad</h1>
      <NovedadForm vehicles={vehicles} />
    </div>
  )
}
