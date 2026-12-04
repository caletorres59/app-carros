import { db } from '@/lib/db'
import { parseCalendarDate } from '@/domain/date'
import { writeAudit } from '@/lib/audit'
import { AppError } from '@/domain/errors'
import { generateAccessCode, normalizeAccessCode } from '@/lib/utils'
import type { WorkshopVisitInput } from '@/lib/validators/taller'

const MECANICO_EMAIL = 'mecanico@flota.local'

// ─────────────────────────── Acceso del mecánico ───────────────────────────

/** El (único) usuario MECANICO + su código. Lo usa la pantalla de Cale en /mecanico. */
export async function getMecanicoAccess() {
  const user = await db.user.findFirst({
    where: { role: 'MECANICO' },
    select: { id: true, name: true, accessCode: true, isActive: true, lastLoginAt: true },
  })
  return user
}

/** Genera un código nuevo para el mecánico (invalida el anterior). */
export async function regenerateMecanicoCode(actorId: string): Promise<string> {
  const user = await db.user.findFirst({ where: { role: 'MECANICO' }, select: { id: true } })
  if (!user) throw AppError.notFound('No existe el usuario mecánico. Corré el seed.')

  let code = generateAccessCode(6)
  // Colisión improbable, pero por las dudas.
  for (let i = 0; i < 5 && (await db.user.findFirst({ where: { accessCode: code } })); i++) {
    code = generateAccessCode(6)
  }
  await db.user.update({ where: { id: user.id }, data: { accessCode: code } })
  await writeAudit({ actorId, action: 'mecanico.code_regenerated', entity: 'User', entityId: user.id })
  return code
}

// ─────────────────────────── Registrar trabajo de taller ───────────────────────────

/** Registra una visita al taller: crea la Transaction (MAINTENANCE, aprobada),
 *  el Maintenance, y liga la factura + fotos como Document. Entra directo al
 *  libro y a la hoja de vida. No toca cuotas. */
export async function registerWorkshopVisit(
  input: WorkshopVisitInput & { invoiceKey?: string | null; photoKeys?: string[] },
  actorId: string,
) {
  const vehicle = await db.vehicle.findUnique({
    where: { id: input.vehicleId },
    select: { id: true, plate: true, currentKm: true },
  })
  if (!vehicle) throw AppError.validation('Vehículo no encontrado')

  const date = parseCalendarDate(input.date)
  const category = input.category.trim()
  const description = input.description.trim()
  const odometerKm = input.odometerKm ?? null

  const tx = await db.transaction.create({
    data: {
      vehicleId: vehicle.id,
      date,
      kind: 'MAINTENANCE',
      direction: 'OUT',
      amount: input.cost,
      category,
      odometerKm,
      notes: description,
      source: 'mecanico',
      approvalStatus: 'APPROVED',
      createdById: actorId,
    },
  })

  await db.maintenance.create({
    data: {
      vehicleId: vehicle.id,
      transactionId: tx.id,
      date,
      odometerKm,
      category,
      description,
      cost: input.cost,
      vendorName: input.vendorName?.trim() || null,
      nextServiceKm: input.nextServiceKm ?? null,
      nextServiceDate: input.nextServiceDate ? parseCalendarDate(input.nextServiceDate) : null,
      createdById: actorId,
    },
  })

  // Factura + fotos → Document + DocumentLink a la tx.
  const docs: { kind: 'VENDOR_INVOICE' | 'DIAGNOSTIC_PHOTO'; storageKey: string; title: string }[] = []
  if (input.invoiceKey) {
    docs.push({ kind: 'VENDOR_INVOICE', storageKey: input.invoiceKey, title: `Factura ${vehicle.plate} · ${input.date} · ${category}` })
  }
  for (const key of input.photoKeys ?? []) {
    docs.push({ kind: 'DIAGNOSTIC_PHOTO', storageKey: key, title: `Foto trabajo ${vehicle.plate} · ${input.date}` })
  }
  for (const d of docs) {
    const doc = await db.document.create({
      data: {
        kind: d.kind,
        title: d.title,
        storageKey: d.storageKey,
        vehicleId: vehicle.id,
        vendorName: d.kind === 'VENDOR_INVOICE' ? input.vendorName?.trim() || null : null,
        amount: d.kind === 'VENDOR_INVOICE' ? input.cost : null,
        issueDate: d.kind === 'VENDOR_INVOICE' ? date : null,
        uploadedById: actorId,
      },
    })
    await db.documentLink.create({ data: { documentId: doc.id, transactionId: tx.id } })
  }

  // Kilometraje del carro
  if (odometerKm && (!vehicle.currentKm || odometerKm > vehicle.currentKm)) {
    await db.vehicle.update({ where: { id: vehicle.id }, data: { currentKm: odometerKm } })
  }

  // Si viene de una novedad, dejarla resuelta.
  if (input.novedadId) {
    await db.novedad.update({
      where: { id: input.novedadId },
      data: {
        status: 'RESUELTA',
        resolvedAt: new Date(),
        resolvedById: actorId,
        resolutionNote: description,
      },
    }).catch(() => undefined)
  }

  await writeAudit({
    actorId,
    action: 'taller.visit_registered',
    entity: 'Transaction',
    entityId: tx.id,
    after: { vehicleId: vehicle.id, cost: input.cost, category, novedadId: input.novedadId ?? null },
  })

  return tx
}

// ─────────────────────────── Inbox del mecánico ───────────────────────────

export async function listTallerNovedades() {
  const rows = await db.novedad.findMany({
    orderBy: [{ status: 'asc' }, { occurredAt: 'desc' }],
    include: {
      vehicle: { select: { plate: true, alias: true } },
      reportedBy: { select: { name: true } },
      _count: { select: { photos: true } },
    },
  })
  return rows
}

export { normalizeAccessCode, MECANICO_EMAIL }
