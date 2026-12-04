import { db } from '@/lib/db'
import type { ContractStatus } from '@prisma/client'
import { parseCalendarDate } from '@/domain/date'
import { AppError } from '@/domain/errors'
import { writeAudit } from '@/lib/audit'
import { storage } from '@/lib/storage'
import type { CreateContractInput, UpdateContractInput } from '@/lib/validators/contracts'

const nombre = (d: { firstName: string; lastName: string }) => `${d.firstName} ${d.lastName}`.trim()

interface ListParams {
  driverId?: string
  status?: ContractStatus
}

export async function listContracts(params: ListParams = {}) {
  const contracts = await db.driverContract.findMany({
    where: {
      ...(params.driverId ? { driverId: params.driverId } : {}),
      ...(params.status ? { status: params.status } : {}),
    },
    orderBy: [{ status: 'asc' }, { startDate: 'desc' }],
    include: {
      driver: { select: { id: true, firstName: true, lastName: true, status: true } },
      vehicle: { select: { plate: true, alias: true } },
    },
  })
  return contracts.map((c) => ({
    id: c.id,
    conductor: nombre(c.driver),
    driverId: c.driver.id,
    driverActivo: c.driver.status === 'ACTIVE',
    vehicle: c.vehicle,
    status: c.status,
    startDate: c.startDate,
    endDate: c.endDate,
    weeklyRate: c.weeklyRate,
    documentId: c.documentId,
    hasDocument: c.documentId !== null,
  }))
}

export async function getContract(id: string) {
  const c = await db.driverContract.findUnique({
    where: { id },
    include: {
      driver: { select: { id: true, firstName: true, lastName: true } },
      vehicle: { select: { plate: true, alias: true } },
      document: { select: { storageKey: true, mimeType: true } },
    },
  })
  if (!c) return null
  let documentUrl: string | null = null
  if (c.document) {
    const store = await storage()
    documentUrl = await store.getSignedUrl(c.document.storageKey, 3600).catch(() => null)
  }
  return { ...c, conductor: nombre(c.driver), documentUrl }
}

async function makeContractDocument(driverId: string, storageKey: string, uploadedById: string) {
  const doc = await db.document.create({
    data: { kind: 'DRIVER_CONTRACT', title: 'Contrato firmado', storageKey, driverId, uploadedById },
  })
  return doc.id
}

export async function createContract(input: CreateContractInput & { actorId: string }) {
  const driver = await db.driver.findUnique({
    where: { id: input.driverId },
    include: { assignments: { where: { isCurrent: true }, take: 1 } },
  })
  if (!driver) throw AppError.notFound('Conductor no encontrado')

  const weeklyRate = input.weeklyRate || driver.assignments[0]?.weeklyRate || 0
  if (weeklyRate <= 0) throw AppError.validation('Indicá la tarifa pactada')

  let documentId: string | null = null
  if (input.documentKey) documentId = await makeContractDocument(driver.id, input.documentKey, input.actorId)

  const contract = await db.driverContract.create({
    data: {
      driverId: driver.id,
      vehicleId: input.vehicleId ?? driver.assignments[0]?.vehicleId ?? null,
      status: input.status ?? 'ACTIVE',
      startDate: parseCalendarDate(input.startDate),
      endDate: input.endDate ? parseCalendarDate(input.endDate) : null,
      weeklyRate,
      depositAmount: input.depositAmount ?? null,
      terms: input.terms ?? null,
      signedAt: input.documentKey ? new Date() : null,
      documentId,
      createdById: input.actorId,
    },
  })
  await writeAudit({
    actorId: input.actorId,
    action: 'contract.create',
    entity: 'DriverContract',
    entityId: contract.id,
    after: { driverId: driver.id, status: contract.status, hasDocument: documentId !== null },
  })
  return contract
}

export async function updateContract(id: string, patch: UpdateContractInput, actorId: string) {
  const contract = await db.driverContract.findUnique({ where: { id }, select: { id: true, driverId: true } })
  if (!contract) throw AppError.notFound('Contrato no encontrado')

  let documentId: string | undefined
  if (patch.documentKey) {
    documentId = await makeContractDocument(contract.driverId, patch.documentKey, actorId)
  }

  await db.driverContract.update({
    where: { id },
    data: {
      ...(patch.vehicleId !== undefined ? { vehicleId: patch.vehicleId || null } : {}),
      ...(patch.startDate ? { startDate: parseCalendarDate(patch.startDate) } : {}),
      ...(patch.endDate !== undefined
        ? { endDate: patch.endDate ? parseCalendarDate(patch.endDate) : null }
        : {}),
      ...(patch.weeklyRate ? { weeklyRate: patch.weeklyRate } : {}),
      ...(patch.depositAmount !== undefined ? { depositAmount: patch.depositAmount ?? null } : {}),
      ...(patch.terms !== undefined ? { terms: patch.terms ?? null } : {}),
      ...(patch.status ? { status: patch.status } : {}),
      ...(documentId ? { documentId, signedAt: new Date() } : {}),
    },
  })
  await writeAudit({ actorId, action: 'contract.update', entity: 'DriverContract', entityId: id, after: patch })
}
