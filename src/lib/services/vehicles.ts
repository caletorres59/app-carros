import { db } from '@/lib/db'
import { calendarDate } from '@/domain/date'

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
    },
  })
  return vehicles.map((v) => ({
    ...v,
    currentAssignment: v.assignments[0] ?? null,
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
      },
    },
  })
  if (!vehicle) return null
  return {
    ...vehicle,
    currentAssignment: vehicle.assignments[0] ?? null,
    soatExpiry:
      vehicle.vehicleDocuments.find((d) => d.docKind === 'SOAT')?.expiryDate ?? null,
    tecnoExpiry:
      vehicle.vehicleDocuments.find((d) => d.docKind === 'TECNO')?.expiryDate ?? null,
  }
}

interface UpdateVehicleInput {
  status?: string
  currentKm?: number | null
  soatExpiry?: string | null
  tecnoExpiry?: string | null
  notes?: string | null
}

/** Actualiza el vehículo y hace upsert de sus documentos SOAT/tecno. */
export async function updateVehicle(id: string, input: UpdateVehicleInput) {
  const vehicle = await db.vehicle.update({
    where: { id },
    data: {
      ...(input.status !== undefined && { status: input.status as never }),
      ...(input.currentKm !== undefined && {
        currentKm: input.currentKm ? Number(input.currentKm) : null,
      }),
      ...(input.notes !== undefined && { notes: input.notes || null }),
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

  return vehicle
}
