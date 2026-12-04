import { z } from 'zod'

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)')
const STATUS = ['DRAFT', 'ACTIVE', 'ENDED', 'TERMINATED'] as const

export const createContractSchema = z.object({
  driverId: z.string().min(1, 'Falta el conductor'),
  vehicleId: z.string().trim().min(1).nullish(),
  startDate: iso,
  endDate: iso.nullish(),
  weeklyRate: z.coerce.number().int().positive('La tarifa debe ser mayor a cero'),
  depositAmount: z.coerce.number().int().min(0).nullish(),
  terms: z.string().trim().max(4000).nullish(),
  status: z.enum(STATUS).optional().default('ACTIVE'),
  documentKey: z.string().trim().min(1).max(400).nullish(),
})
export type CreateContractInput = z.infer<typeof createContractSchema>

export const updateContractSchema = z.object({
  vehicleId: z.string().trim().nullish(),
  startDate: iso.optional(),
  endDate: iso.nullish(),
  weeklyRate: z.coerce.number().int().positive().optional(),
  depositAmount: z.coerce.number().int().min(0).nullish(),
  terms: z.string().trim().max(4000).nullish(),
  status: z.enum(STATUS).optional(),
  documentKey: z.string().trim().min(1).max(400).nullish(),
})
export type UpdateContractInput = z.infer<typeof updateContractSchema>
