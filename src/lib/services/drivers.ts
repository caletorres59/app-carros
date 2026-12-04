import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { AppError } from '@/domain/errors'
import { writeAudit } from '@/lib/audit'

export async function listDrivers() {
  const drivers = await db.driver.findMany({
    where: { deletedAt: null },
    orderBy: [{ status: 'asc' }, { firstName: 'asc' }],
    include: {
      user: { select: { id: true, email: true, isActive: true, lastLoginAt: true } },
      assignments: {
        where: { isCurrent: true },
        take: 1,
        include: { vehicle: { select: { plate: true, alias: true } } },
      },
    },
  })
  return drivers.map((d) => ({
    id: d.id,
    firstName: d.firstName,
    lastName: d.lastName,
    phone: d.phone,
    status: d.status,
    hasAccess: d.user !== null,
    email: d.user?.email ?? null,
    lastLoginAt: d.user?.lastLoginAt ?? null,
    vehicle: d.assignments[0]?.vehicle ?? null,
  }))
}

export async function getDriver(id: string) {
  const d = await db.driver.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, isActive: true, lastLoginAt: true, mustChangePassword: true } },
      assignments: {
        orderBy: { startDate: 'desc' },
        include: { vehicle: { select: { plate: true, alias: true } } },
      },
      contracts: {
        orderBy: [{ status: 'asc' }, { startDate: 'desc' }],
        include: { vehicle: { select: { plate: true, alias: true } } },
      },
    },
  })
  if (!d) return null
  return d
}

// Crea la cuenta de acceso (rol DRIVER) para un conductor que aún no la tiene.
// El conductor entra solo con la placa de su carro (provider 'driver-plate' en
// auth.ts), sin usuario ni contraseña. El email/passwordHash de abajo son solo
// un identificador interno para el esquema — nunca se le comunican al conductor.
function slugEmail(firstName: string, lastName: string): string {
  const base = `${firstName}.${lastName}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z.]/g, '')
  return `${base}@flota.local`
}

export async function createDriverAccess(driverId: string, actorId?: string) {
  const driver = await db.driver.findUnique({ where: { id: driverId }, include: { user: true } })
  if (!driver) throw AppError.notFound('Conductor no encontrado')
  if (driver.user) throw AppError.conflict('Este conductor ya tiene una cuenta de acceso')

  const base = slugEmail(driver.firstName, driver.lastName)
  let email = base
  for (let i = 2; await db.user.findUnique({ where: { email } }); i++) {
    email = base.replace('@', `${i}@`)
  }

  const user = await db.user.create({
    data: {
      email,
      name: `${driver.firstName} ${driver.lastName}`.trim(),
      role: 'DRIVER',
      driverId: driver.id,
      isActive: true,
      mustChangePassword: false,
      passwordHash: await bcrypt.hash(crypto.randomUUID(), 10),
    },
  })
  await writeAudit({ actorId, action: 'driver.access_created', entity: 'User', entityId: user.id, after: { driverId, email } })
  return { id: user.id, email }
}
