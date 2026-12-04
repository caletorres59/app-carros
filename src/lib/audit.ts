import { db } from '@/lib/db'
import type { Prisma } from '@prisma/client'

// Escribe una entrada de AuditLog por cada mutación relevante.
// Nunca tumba la operación: si el log falla, se traga el error.

interface AuditInput {
  actorId?: string | null
  action: string // "transaction.create", "vehicle.update", "novedad.resolve"…
  entity: string // "Transaction", "Vehicle", "Novedad"…
  entityId: string
  before?: unknown
  after?: unknown
}

/** Serializa a JSON plano (fechas → string, sin undefined) para columnas Json. */
function toJson(v: unknown): Prisma.InputJsonValue | undefined {
  if (v === undefined || v === null) return undefined
  return JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue
}

export async function writeAudit(input: AuditInput): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId,
        before: toJson(input.before),
        after: toJson(input.after),
      },
    })
  } catch (e) {
    console.error('[audit] no se pudo escribir el log:', e)
  }
}
