import { z } from 'zod'

const DOC_KINDS = [
  'DRIVER_CONTRACT',
  'DRIVER_ID',
  'DRIVER_LICENSE',
  'PAYMENT_RECEIPT',
  'VENDOR_INVOICE',
  'SOAT',
  'TECNO',
  'PROPERTY_CARD',
  'INSURANCE_POLICY',
  'DIAGNOSTIC_PHOTO',
  'NOVEDAD_PHOTO',
  'OTHER',
] as const

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)')

export const createDocumentSchema = z.object({
  kind: z.enum(DOC_KINDS),
  title: z.string().trim().min(1, 'Falta el título').max(200),
  storageKey: z.string().trim().min(1).max(400),
  mimeType: z.string().trim().max(120).nullish(),
  sizeBytes: z.coerce.number().int().positive().nullish(),
  capturedAt: iso.nullish(),
  vehicleId: z.string().trim().min(1).nullish(),
  driverId: z.string().trim().min(1).nullish(),
  vendorName: z.string().trim().max(160).nullish(),
  amount: z.coerce.number().int().positive().nullish(),
  issueDate: iso.nullish(),
  transactionIds: z.array(z.string().min(1)).optional(),
})
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>

export const updateDocumentSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  kind: z.enum(DOC_KINDS).optional(),
  vehicleId: z.string().trim().nullish(),
  driverId: z.string().trim().nullish(),
  vendorName: z.string().trim().max(160).nullish(),
  amount: z.coerce.number().int().positive().nullish(),
  issueDate: iso.nullish(),
})
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>

export const linkTransactionsSchema = z.object({
  transactionIds: z.array(z.string().min(1)).min(1, 'Elegí al menos un gasto'),
})

export const invoiceLineSchema = z.object({
  amount: z.coerce.number().int('Entero').positive('El monto debe ser mayor a cero'),
  category: z.string().trim().min(1, 'Falta la categoría').max(120),
  date: iso,
  km: z.coerce.number().int().positive().nullish(),
  notes: z.string().trim().max(2000).nullish(),
})
export type InvoiceLineInput = z.infer<typeof invoiceLineSchema>
