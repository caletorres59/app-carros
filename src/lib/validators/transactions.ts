import { z } from 'zod'

const TX_KINDS = ['PAYMENT', 'EXPENSE', 'MAINTENANCE', 'ADJUSTMENT'] as const

export const createTransactionSchema = z.object({
  vehicleId: z.string().min(1, 'Falta el vehículo'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)'),
  kind: z.enum(TX_KINDS),
  amount: z.coerce.number().int('El monto debe ser un entero').positive('El monto debe ser mayor a cero'),
  pendingAmount: z.coerce.number().int().min(0).optional().default(0),
  category: z.string().trim().min(1).max(120).nullish(),
  km: z.coerce.number().int().positive().nullish(),
  notes: z.string().trim().max(2000).nullish(),
  // Gasto/Mantenimiento: si viene en true, se descuenta de la cuota semanal del
  // carro (crea un ChargeAdjustment negativo) sin tocar el monto del gasto.
  deductFromCuota: z.coerce.boolean().optional().default(false),
  // Factura y datos de mantenimiento (opcionales)
  invoiceKey: z.string().trim().min(1).max(400).nullish(),
  vendorName: z.string().trim().min(1).max(160).nullish(),
  nextServiceKm: z.coerce.number().int().positive().nullish(),
  nextServiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida').nullish(),
})

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>
