import { db } from '@/lib/db'
import type { NovedadCategory, NovedadStatus } from '@prisma/client'

// Hoja de vida del vehículo (solo OWNER). Solo lectura: fusiona el historial de
// taller (Maintenance) con las novedades mecánicas / accidentes del mismo carro.
// Las intervenciones se siguen creando desde "Nueva transacción → Mantenimiento".

export type HistoryEvent =
  | {
      kind: 'maint'
      id: string
      date: Date
      category: string
      description: string
      cost: number
      vendorName: string | null
      odometerKm: number | null
      nextServiceKm: number | null
      nextServiceDate: Date | null
      docId: string | null
    }
  | {
      kind: 'novedad'
      id: string
      date: Date
      category: NovedadCategory
      description: string
      status: NovedadStatus
      photoCount: number
    }

const NOVEDAD_KINDS: NovedadCategory[] = ['MECANICO', 'ACCIDENTE']

export interface VehicleHistory {
  vehicle: {
    id: string
    plate: string
    alias: string
    brand: string
    model: string
    year: number | null
    currentKm: number | null
  } | null
  events: HistoryEvent[]
}

export async function getVehicleHistory(plate: string): Promise<VehicleHistory> {
  const vehicle = await db.vehicle.findFirst({
    where: { plate: decodeURIComponent(plate), deletedAt: null },
    select: {
      id: true,
      plate: true,
      alias: true,
      brand: true,
      model: true,
      year: true,
      currentKm: true,
    },
  })
  if (!vehicle) return { vehicle: null, events: [] }

  const [maints, novedades] = await Promise.all([
    db.maintenance.findMany({
      where: { vehicleId: vehicle.id },
      orderBy: { date: 'desc' },
      include: {
        transaction: {
          select: { documentLinks: { select: { document: { select: { id: true } } } } },
        },
      },
    }),
    db.novedad.findMany({
      where: { vehicleId: vehicle.id, category: { in: NOVEDAD_KINDS } },
      orderBy: { occurredAt: 'desc' },
      include: { _count: { select: { photos: true } } },
    }),
  ])

  const events: HistoryEvent[] = [
    ...maints.map((m): HistoryEvent => ({
      kind: 'maint',
      id: m.id,
      date: m.date,
      category: m.category,
      description: m.description,
      cost: m.cost,
      vendorName: m.vendorName,
      odometerKm: m.odometerKm,
      nextServiceKm: m.nextServiceKm,
      nextServiceDate: m.nextServiceDate,
      docId: m.transaction?.documentLinks[0]?.document.id ?? null,
    })),
    ...novedades.map((n): HistoryEvent => ({
      kind: 'novedad',
      id: n.id,
      date: n.occurredAt,
      category: n.category,
      description: n.description,
      status: n.status,
      photoCount: n._count.photos,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime())

  return { vehicle, events }
}
