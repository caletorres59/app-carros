import { db } from '@/lib/db'
import type { NovedadCategory, NovedadStatus } from '@prisma/client'
import { AppError } from '@/domain/errors'
import { writeAudit } from '@/lib/audit'
import { notifyNovedadCreated, notifyCitaTaller, notifyUsers } from '@/lib/notify'
import { NOVEDAD_STATUS_LABEL } from '@/domain/labels'
import { storage } from '@/lib/storage'
import { parseCalendarDate } from '@/domain/date'
import type { Session } from '@/lib/auth/policy'

interface CreateNovedadInput {
  reportedById: string
  vehicleId: string
  category: NovedadCategory
  description: string
  location?: string | null
  occurredAt: string // YYYY-MM-DD
  photoKeys: string[]
}

export async function createNovedad(input: CreateNovedadInput) {
  const vehicle = await db.vehicle.findUnique({ where: { id: input.vehicleId }, select: { id: true } })
  if (!vehicle) throw AppError.validation('Vehículo no encontrado')

  const reporter = await db.user.findUnique({ where: { id: input.reportedById }, select: { driverId: true } })

  const novedad = await db.novedad.create({
    data: {
      vehicleId: input.vehicleId,
      reportedById: input.reportedById,
      driverId: reporter?.driverId ?? null,
      category: input.category,
      description: input.description.trim(),
      location: input.location?.trim() || null,
      occurredAt: new Date(`${input.occurredAt}T12:00:00.000Z`),
      photos: {
        create: input.photoKeys.map((storageKey) => ({ storageKey })),
      },
    },
    include: { vehicle: { select: { plate: true, alias: true } } },
  })

  await writeAudit({ actorId: input.reportedById, action: 'novedad.create', entity: 'Novedad', entityId: novedad.id, after: { vehicleId: novedad.vehicleId, category: novedad.category } })
  await notifyNovedadCreated({ ...novedad, plate: novedad.vehicle.plate })
  return novedad
}

export async function listMine(userId: string) {
  return db.novedad.findMany({
    where: { reportedById: userId },
    orderBy: { createdAt: 'desc' },
    include: { vehicle: { select: { plate: true, alias: true } }, _count: { select: { photos: true } } },
  })
}

interface InboxFilters {
  status?: NovedadStatus
  vehicleId?: string
  category?: NovedadCategory
}

export async function listInbox(filters: InboxFilters = {}) {
  return db.novedad.findMany({
    where: {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.vehicleId ? { vehicleId: filters.vehicleId } : {}),
      ...(filters.category ? { category: filters.category } : {}),
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    include: {
      vehicle: { select: { plate: true, alias: true } },
      reportedBy: { select: { name: true } },
      _count: { select: { photos: true } },
    },
  })
}

export function countOpenNovedades() {
  return db.novedad.count({ where: { status: 'ABIERTA' } })
}

/** Detalle con URLs de foto firmadas. DRIVER solo puede ver las suyas. */
export async function getNovedad(id: string, session: Session) {
  const novedad = await db.novedad.findUnique({
    where: { id },
    include: {
      vehicle: { select: { plate: true, alias: true } },
      reportedBy: { select: { name: true } },
      resolvedBy: { select: { name: true } },
      assignedTo: { select: { name: true } },
      photos: true,
    },
  })
  if (!novedad) return null
  if (session.user.role === 'DRIVER' && novedad.reportedById !== session.user.id) {
    throw AppError.forbidden()
  }

  const store = await storage()
  const photos = await Promise.all(
    novedad.photos.map(async (p) => ({
      id: p.id,
      url: await store.getSignedUrl(p.storageKey, 3600).catch(() => null),
    }))
  )
  return { ...novedad, photos }
}

interface UpdateStatusInput {
  status: NovedadStatus
  assignedToId?: string | null
  resolutionNote?: string | null
}

export async function updateStatus(id: string, input: UpdateStatusInput, session: Session) {
  const before = await db.novedad.findUnique({
    where: { id },
    select: {
      status: true,
      driver: { select: { user: { select: { id: true } } } },
      vehicle: { select: { plate: true } },
    },
  })
  if (!before) throw AppError.notFound('Novedad no encontrada')

  const resolving = input.status === 'RESUELTA'
  const novedad = await db.novedad.update({
    where: { id },
    data: {
      status: input.status,
      ...(input.assignedToId !== undefined ? { assignedToId: input.assignedToId } : {}),
      resolutionNote: input.resolutionNote?.trim() || null,
      resolvedAt: resolving ? new Date() : null,
      resolvedById: resolving ? session.user.id : null,
    },
  })
  await writeAudit({
    actorId: session.user.id,
    action: `novedad.${input.status.toLowerCase()}`,
    entity: 'Novedad',
    entityId: id,
    before: { status: before.status },
    after: { status: novedad.status },
  })

  // El conductor del carro se entera del cambio de estado — solo in-app.
  const driverUserId = before.driver?.user?.id
  if (driverUserId && before.status !== novedad.status) {
    await notifyUsers([driverUserId], 'novedad.updated', {
      novedadId: id,
      title: `Novedad ${before.vehicle.plate} · ${NOVEDAD_STATUS_LABEL[novedad.status]}`,
      href: `/portal/${id}`,
    })
  }
  return novedad
}

interface AppointmentInput {
  appointmentAt: string // YYYY-MM-DD
  appointmentNote?: string | null
  mechanicNotes?: string | null
}

/** El mecánico (o owner/admin) escribe el diagnóstico y agenda la cita en el taller. */
export async function setAppointment(id: string, input: AppointmentInput, session: Session) {
  const before = await db.novedad.findUnique({
    where: { id },
    include: {
      vehicle: { select: { plate: true } },
      driver: { select: { user: { select: { id: true } } } },
    },
  })
  if (!before) throw AppError.notFound('Novedad no encontrada')

  const appointmentAt = parseCalendarDate(input.appointmentAt)
  const novedad = await db.novedad.update({
    where: { id },
    data: {
      appointmentAt,
      appointmentNote: input.appointmentNote?.trim() || null,
      appointmentSetById: session.user.id,
      mechanicNotes: input.mechanicNotes?.trim() || before.mechanicNotes || null,
      status: before.status === 'RESUELTA' ? before.status : 'AGENDADA',
    },
  })

  await writeAudit({
    actorId: session.user.id,
    action: 'novedad.appointment',
    entity: 'Novedad',
    entityId: id,
    after: { appointmentAt: appointmentAt.toISOString(), appointmentNote: novedad.appointmentNote },
  })
  await notifyCitaTaller({
    id: novedad.id,
    vehicleId: novedad.vehicleId,
    plate: before.vehicle.plate,
    driverUserId: before.driver?.user?.id ?? null,
    appointmentAt,
    appointmentNote: novedad.appointmentNote,
  })
  return novedad
}
