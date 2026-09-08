import type { Role } from '@prisma/client'
import { auth } from '@/lib/auth'
import { AppError } from '@/domain/errors'

// RBAC central. Fuente única de "quién puede hacer qué".
// Las API routes y los servicios llaman assertCan(session, action); nunca chequean
// el rol a mano.

export type SessionUser = {
  id: string
  role: Role
  driverId: string | null
  name?: string | null
}

export type Session = { user: SessionUser }

export type Action =
  | 'transactions:read'
  | 'transactions:write'
  | 'vehicles:read'
  | 'vehicles:write'
  | 'desfases:read'
  | 'reports:read'
  | 'workedDays:read'
  | 'workedDays:write'
  | 'drivers:read'
  | 'drivers:manage'
  | 'novedades:read'
  | 'novedades:report'
  | 'novedades:resolve'
  | 'payments:read'
  | 'payments:write'
  | 'charges:manage'
  | 'assignments:manage'
  | 'documents:read'
  | 'documents:write'
  | 'contracts:read'
  | 'contracts:manage'
  | 'vehicleHistory:read'
  | 'approvals:read'
  | 'approvals:decide'
  | 'taller:read'
  | 'maintenance:register'
  | 'novedades:appointment'
  | 'mecanico:manage'

const OWNER_ADMIN: Action[] = [
  'transactions:read',
  'transactions:write',
  'vehicles:read',
  'vehicles:write',
  'desfases:read',
  'reports:read',
  'workedDays:read',
  'workedDays:write',
  'drivers:read',
  'drivers:manage',
  'novedades:read',
  'novedades:resolve',
  'payments:read',
  'payments:write',
  'charges:manage',
  'assignments:manage',
  'documents:read',
  'documents:write',
  'contracts:read',
  'contracts:manage',
  'approvals:read',
  // Sara también puede registrar trabajos de taller y agendar citas.
  'maintenance:register',
  'novedades:appointment',
]

// Acciones exclusivas del dueño (Carlos). Sara (ADMIN) NO las tiene.
// Patrón para futuras acciones solo-OWNER: agregarlas acá.
const OWNER_ONLY: Action[] = ['vehicleHistory:read', 'approvals:decide', 'mecanico:manage']

// El mecánico externo: portal del taller, hojas de vida de toda la flota, registrar
// trabajos y atender novedades (diagnóstico + cita). No ve finanzas ni cartera.
const MECANICO: Action[] = [
  'taller:read',
  'maintenance:register',
  'novedades:read',
  'novedades:resolve',
  'novedades:appointment',
  'vehicleHistory:read',
  'vehicles:read',
]

const PERMISSIONS: Record<Role, Set<Action>> = {
  OWNER: new Set([...OWNER_ADMIN, ...OWNER_ONLY]),
  ADMIN: new Set(OWNER_ADMIN),
  DRIVER: new Set<Action>(['novedades:read', 'novedades:report']),
  MECANICO: new Set(MECANICO),
}

/** ¿La sesión puede ejecutar la acción? Función pura. */
export function can(session: Session | null | undefined, action: Action): boolean {
  const role = session?.user?.role
  if (!role) return false
  return PERMISSIONS[role].has(action)
}

/** Lanza AppError.forbidden si la sesión no puede ejecutar la acción. */
export function assertCan(session: Session | null | undefined, action: Action): asserts session is Session {
  if (!session?.user) throw AppError.unauthorized()
  if (!can(session, action)) throw AppError.forbidden()
}

/** Devuelve la sesión activa o lanza AppError.unauthorized. */
export async function requireSession(): Promise<Session> {
  const session = await auth()
  if (!session?.user?.id) throw AppError.unauthorized()
  return session as Session
}

/** Sesión + permiso en un solo paso. */
export async function requireCan(action: Action): Promise<Session> {
  const session = await requireSession()
  assertCan(session, action)
  return session
}
