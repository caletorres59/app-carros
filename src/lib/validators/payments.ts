import { z } from 'zod'

export const createPaymentSchema = z.object({
  vehicleId: z.string().min(1, 'Falta el vehículo'),
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Semana inválida (YYYY-MM-DD)'),
  amount: z.coerce
    .number()
    .int('El monto debe ser un entero')
    .positive('El monto debe ser mayor a cero'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)'),
  receiptKey: z.string().trim().min(1).max(400).nullish(),
  notes: z.string().trim().max(2000).nullish(),
})

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>
