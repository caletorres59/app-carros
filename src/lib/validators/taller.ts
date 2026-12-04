import { z } from 'zod'

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)')

export const workshopVisitSchema = z.object({
  vehicleId: z.string().min(1, 'Falta el vehículo'),
  date: DATE,
  category: z.string().trim().min(2, 'Falta la categoría').max(80),
  description: z.string().trim().min(3, 'Contá qué se hizo').max(2000),
  cost: z.coerce.number().int('El monto debe ser un entero').positive('El monto debe ser mayor a cero'),
  odometerKm: z.coerce.number().int().positive().nullish(),
  vendorName: z.string().trim().min(1).max(160).nullish(),
  nextServiceKm: z.coerce.number().int().positive().nullish(),
  nextServiceDate: DATE.nullish(),
  novedadId: z.string().min(1).nullish(),
  invoiceKey: z.string().trim().min(1).max(400).nullish(),
  photoKeys: z.array(z.string().min(1)).max(4).optional().default([]),
})
export type WorkshopVisitInput = z.infer<typeof workshopVisitSchema>

export const appointmentSchema = z.object({
  appointmentAt: DATE,
  appointmentNote: z.string().trim().max(400).nullish(),
  mechanicNotes: z.string().trim().max(2000).nullish(),
})
export type AppointmentInput = z.infer<typeof appointmentSchema>
