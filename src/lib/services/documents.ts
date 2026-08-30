import { db } from '@/lib/db'
import type { DocKind, TxKind } from '@prisma/client'
import { parseCalendarDate } from '@/domain/date'
import { AppError } from '@/domain/errors'
import { writeAudit } from '@/lib/audit'
import { storage } from '@/lib/storage'
import type {
  CreateDocumentInput,
  UpdateDocumentInput,
  InvoiceLineInput,
} from '@/lib/validators/documents'

const isImage = (mime: string | null | undefined) => !!mime && mime.startsWith('image/')

// ─────────────────────────── Lectura ───────────────────────────

interface ListParams {
  kind?: DocKind
  vehicleId?: string
  driverId?: string
  month?: string // "2026-04"
  sinFactura?: boolean // solo VENDOR_INVOICE sin ninguna transacción ligada
}

export async function listDocuments(params: ListParams = {}) {
  const where: Record<string, unknown> = { deletedAt: null }
  if (params.kind) where.kind = params.kind
  if (params.vehicleId) where.vehicleId = params.vehicleId
  if (params.driverId) where.driverId = params.driverId
  if (params.month) {
    const [y, m] = params.month.split('-').map(Number)
    where.OR = [
      { capturedAt: { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) } },
      { issueDate: { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) } },
    ]
  }
  if (params.sinFactura) {
    where.kind = 'VENDOR_INVOICE'
    where.links = { none: {} }
  }

  const docs = await db.document.findMany({
    where,
    orderBy: [{ capturedAt: 'desc' }, { createdAt: 'desc' }],
    take: 300,
    include: {
      vehicle: { select: { plate: true, alias: true } },
      driver: { select: { firstName: true, lastName: true } },
      _count: { select: { links: true } },
    },
  })

  const store = await storage()
  return Promise.all(
    docs.map(async (d) => ({
      id: d.id,
      kind: d.kind,
      title: d.title,
      mimeType: d.mimeType,
      isImage: isImage(d.mimeType),
      date: d.capturedAt ?? d.issueDate ?? d.createdAt,
      vehicle: d.vehicle,
      driver: d.driver ? `${d.driver.firstName} ${d.driver.lastName}`.trim() : null,
      vendorName: d.vendorName,
      amount: d.amount,
      links: d._count.links,
      url: await store.getSignedUrl(d.storageKey, 3600).catch(() => null),
    })),
  )
}

export async function getDocument(id: string) {
  const d = await db.document.findFirst({
    where: { id, deletedAt: null },
    include: {
      vehicle: { select: { id: true, plate: true, alias: true } },
      driver: { select: { id: true, firstName: true, lastName: true } },
      links: {
        include: {
          transaction: {
            select: {
              id: true,
              date: true,
              kind: true,
              amount: true,
              category: true,
              vehicle: { select: { plate: true } },
            },
          },
        },
      },
    },
  })
  if (!d) return null
  const store = await storage()
  return {
    ...d,
    isImage: isImage(d.mimeType),
    url: await store.getSignedUrl(d.storageKey, 3600).catch(() => null),
  }
}

// ─────────────────────────── Escritura ───────────────────────────

export async function createDocument(input: CreateDocumentInput & { uploadedById: string }) {
  const doc = await db.document.create({
    data: {
      kind: input.kind,
      title: input.title.trim(),
      storageKey: input.storageKey,
      mimeType: input.mimeType ?? null,
      sizeBytes: input.sizeBytes ?? null,
      capturedAt: input.capturedAt ? parseCalendarDate(input.capturedAt) : null,
      vehicleId: input.vehicleId ?? null,
      driverId: input.driverId ?? null,
      vendorName: input.vendorName ?? null,
      amount: input.amount ?? null,
      issueDate: input.issueDate ? parseCalendarDate(input.issueDate) : null,
      uploadedById: input.uploadedById,
    },
  })
  if (input.transactionIds?.length) {
    await db.documentLink.createMany({
      data: input.transactionIds.map((transactionId) => ({ documentId: doc.id, transactionId })),
      skipDuplicates: true,
    })
  }
  await writeAudit({
    actorId: input.uploadedById,
    action: 'document.create',
    entity: 'Document',
    entityId: doc.id,
    after: { kind: doc.kind, title: doc.title, vehicleId: doc.vehicleId },
  })
  return doc
}

export async function updateDocument(id: string, patch: UpdateDocumentInput, actorId: string) {
  const doc = await db.document.findFirst({ where: { id, deletedAt: null }, select: { id: true } })
  if (!doc) throw AppError.notFound('Documento no encontrado')
  await db.document.update({
    where: { id },
    data: {
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.kind !== undefined ? { kind: patch.kind } : {}),
      ...(patch.vehicleId !== undefined ? { vehicleId: patch.vehicleId || null } : {}),
      ...(patch.driverId !== undefined ? { driverId: patch.driverId || null } : {}),
      ...(patch.vendorName !== undefined ? { vendorName: patch.vendorName || null } : {}),
      ...(patch.amount !== undefined ? { amount: patch.amount ?? null } : {}),
      ...(patch.issueDate !== undefined
        ? { issueDate: patch.issueDate ? parseCalendarDate(patch.issueDate) : null }
        : {}),
    },
  })
  await writeAudit({ actorId, action: 'document.update', entity: 'Document', entityId: id, after: patch })
}

export async function linkTransactions(docId: string, transactionIds: string[], actorId: string) {
  const doc = await db.document.findFirst({ where: { id: docId, deletedAt: null }, select: { id: true } })
  if (!doc) throw AppError.notFound('Documento no encontrado')
  await db.documentLink.createMany({
    data: transactionIds.map((transactionId) => ({ documentId: docId, transactionId })),
    skipDuplicates: true,
  })
  await writeAudit({ actorId, action: 'document.link', entity: 'Document', entityId: docId, after: { transactionIds } })
}

export async function unlinkTransaction(docId: string, transactionId: string, actorId: string) {
  await db.documentLink.deleteMany({ where: { documentId: docId, transactionId } })
  await writeAudit({ actorId, action: 'document.unlink', entity: 'Document', entityId: docId, after: { transactionId } })
}

const MAINT_CATEGORIES = new Set([
  'Cambio de aceite',
  'Llantas',
  'Frenos',
  'Suspensión',
  'Distribución',
  'Eléctrico',
  'Tecnomecánica',
  'Lavado / parqueadero',
])

/** Crea una línea de gasto y la liga a la factura. Para partir una factura. */
export async function addInvoiceLine(docId: string, input: InvoiceLineInput, actorId: string) {
  const doc = await db.document.findFirst({
    where: { id: docId, deletedAt: null },
    select: { id: true, vehicleId: true, vendorName: true },
  })
  if (!doc) throw AppError.notFound('Documento no encontrado')
  if (!doc.vehicleId) throw AppError.validation('La factura no tiene vehículo asignado')

  const date = parseCalendarDate(input.date)
  const kind: TxKind = MAINT_CATEGORIES.has(input.category) ? 'MAINTENANCE' : 'EXPENSE'

  const tx = await db.transaction.create({
    data: {
      vehicleId: doc.vehicleId,
      date,
      kind,
      direction: 'OUT',
      amount: input.amount,
      pendingAmount: 0,
      category: input.category,
      odometerKm: input.km ?? null,
      notes: input.notes ?? null,
      source: 'manual',
      createdById: actorId,
    },
  })
  if (kind === 'MAINTENANCE') {
    await db.maintenance.create({
      data: {
        vehicleId: doc.vehicleId,
        transactionId: tx.id,
        date,
        odometerKm: input.km ?? null,
        category: input.category,
        description: input.notes ?? input.category,
        cost: input.amount,
        vendorName: doc.vendorName,
        createdById: actorId,
      },
    })
  }
  await db.documentLink.create({ data: { documentId: docId, transactionId: tx.id } })
  await writeAudit({
    actorId,
    action: 'document.invoice_line',
    entity: 'Document',
    entityId: docId,
    after: { transactionId: tx.id, amount: input.amount, category: input.category },
  })
  return tx
}

export async function softDeleteDocument(id: string, actorId: string) {
  const doc = await db.document.findFirst({
    where: { id, deletedAt: null },
    include: { contract: { select: { id: true } }, vehicleDocument: { select: { id: true } } },
  })
  if (!doc) throw AppError.notFound('Documento no encontrado')
  if (doc.contract) await db.driverContract.update({ where: { id: doc.contract.id }, data: { documentId: null } })
  if (doc.vehicleDocument) {
    await db.vehicleDocument.update({ where: { id: doc.vehicleDocument.id }, data: { documentId: null } })
  }
  await db.document.update({ where: { id }, data: { deletedAt: new Date() } })
  await writeAudit({ actorId, action: 'document.delete', entity: 'Document', entityId: id })
}
