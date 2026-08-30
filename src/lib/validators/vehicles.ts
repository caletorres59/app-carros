import { z } from 'zod'

const VEHICLE_STATUS = ['ACTIVE', 'WORKSHOP', 'INACTIVE', 'SOLD'] as const

// Los formularios mandan "" para los campos vacíos → tratarlo como null.
const emptyToNull = (v: unknown) => (v === '' ? null : v)
const isoDate = z.preprocess(emptyToNull, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida').nullable())

export const updateVehicleSchema = z.object({
  status: z.enum(VEHICLE_STATUS).optional(),
  currentKm: z.preprocess(emptyToNull, z.coerce.number().int().min(0).nullable()).optional(),
  soatExpiry: isoDate.optional(),
  tecnoExpiry: isoDate.optional(),
  notes: z.preprocess(emptyToNull, z.string().trim().max(2000).nullable()).optional(),
})

export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>
