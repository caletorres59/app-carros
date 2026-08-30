import { z } from 'zod'

export const generateChargesSchema = z.object({
  vehicleId: z.string().min(1).optional(),
})
export type GenerateChargesInput = z.infer<typeof generateChargesSchema>

export const chargeAdjustmentSchema = z.object({
  amount: z.coerce
    .number()
    .int('El ajuste debe ser un entero')
    .refine((n) => n !== 0, 'El ajuste no puede ser cero'),
  reason: z.string().trim().min(1, 'Falta el motivo del ajuste').max(200),
})
export type ChargeAdjustmentInput = z.infer<typeof chargeAdjustmentSchema>
