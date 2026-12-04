import { db } from '@/lib/db'
import { calendarDate } from '@/domain/date'
import { writeAudit } from '@/lib/audit'
import type { UpdateVehicleInput } from '@/lib/validators/vehicles'

/** Vehículos con su conductor y cuota vigentes. */
export async function listVehicles() {
  const vehicles = await db.vehicle.findMany({
    where: { deletedAt: null },
    orderBy: { alias: 'asc' },
    include: {
      assignments: {
        where: { isCurrent: true },
        take: 1,
        include: { driver: true },
      },
      vehicleDocuments: true,
    },
  })
  return vehicles.map((v) => ({
    ...v,
    currentAssignment: v.assignments[0] ?? null,
    soatExpiry: v.vehicleDocuments.find((d) => d.docKind === 'SOAT')?.expiryDate ?? null,
    tecnoExpiry: v.vehicleDocuments.find((d) => d.docKind === 'TECNO')?.expiryDate ?? null,
  }))
}

export async function getVehicleByPlate(plate: string) {
  const vehicle = await db.vehicle.findFirst({
    where: { plate: decodeURIComponent(plate), deletedAt: null },
    include: {
      assignments: {
        where: { isCurrent: true },
        take: 1,
        include: { driver: true },
      },
      vehicleDocuments: true,
      transactions: {
        where: { deletedAt: null },
        orderBy: { date: 'desc' },
        take: 20,
        include: { documentLinks: { select: { document: { select: { id: true } } } } },
      },
    },
  })
  if (!vehicle) return null

  const since = new Date()
  since.setUTCDate(since.getUTCDate() - 30)
  const last30 = await db.transaction.groupBy({
    by: ['direction'],
    where: { vehicleId: vehicle.id, deletedAt: null, date: { gte: since } },
    _sum: { amount: true },
  })
  const resumen30d = {
    income: last30.find((r) => r.direction === 'IN')?._sum.amount ?? 0,
    expense: last30.find((r) => r.direction === 'OUT')?._sum.amount ?? 0,
  }

  return {
    ...vehicle,
    currentAssignment: vehicle.assignments[0] ?? null,
    resumen30d,
    soatExpiry:
      vehicle.vehicleDocuments.find((d) => d.docKind === 'SOAT')?.expiryDate ?? null,
    tecnoExpiry:
      vehicle.vehicleDocuments.find((d) => d.docKind === 'TECNO')?.expiryDate ?? null,
  }
}

/** Actualiza el vehículo y hace upsert de sus documentos SOAT/tecno.
 *  El input ya viene validado por `updateVehicleSchema`. */
export async function updateVehicle(id: string, input: UpdateVehicleInput, actorId?: string) {
  const vehicle = await db.vehicle.update({
    where: { id },
    data: {
      ...(input.status !== undefined && { status: input.status }),
      ...(input.currentKm !== undefined && { currentKm: input.currentKm ?? null }),
      ...(input.notes !== undefined && { notes: input.notes ?? null }),
    },
  })

  for (const [kind, iso] of [
    ['SOAT', input.soatExpiry],
    ['TECNO', input.tecnoExpiry],
  ] as const) {
    if (iso === undefined) continue
    const existing = await db.vehicleDocument.findFirst({
      where: { vehicleId: id, docKind: kind },
    })
    const expiryDate = iso ? calendarDate(...(iso.split('-').map(Number) as [number, number, number])) : null
    if (existing) {
      await db.vehicleDocument.update({ where: { id: existing.id }, data: { expiryDate } })
    } else if (expiryDate) {
      await db.vehicleDocument.create({ data: { vehicleId: id, docKind: kind, expiryDate } })
    }
  }

  await writeAudit({
    actorId,
    action: 'vehicle.update',
    entity: 'Vehicle',
    entityId: id,
    after: input,
  })

  return vehicle
}
