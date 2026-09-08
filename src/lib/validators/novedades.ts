import { z } from 'zod'

const CATEGORIES = ['ACCIDENTE', 'MECANICO', 'MULTA', 'DOCUMENTO', 'COMBUSTIBLE', 'ROBO_VANDALISMO', 'OTRO'] as const
const STATUSES = ['ABIERTA', 'EN_REVISION', 'RESUELTA'] as const

export const createNovedadSchema = z.object({
  vehicleId: z.string().min(1, 'Falta el vehículo'),
  category: z.enum(CATEGORIES),
  description: z.string().trim().min(5, 'Contá qué pasó (mínimo 5 caracteres)').max(2000),
  location: z.string().trim().max(200).nullish(),
  occurredAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida'),
  photoKeys: z.array(z.string()).min(1, 'Agregá al menos una foto').max(4, 'Máximo 4 fotos'),
})

export const updateNovedadStatusSchema = z.object({
  status: z.enum(STATUSES),
  assignedToId: z.string().nullish(),
  resolutionNote: z.string().trim().max(2000).nullish(),
})

export type CreateNovedadInput = z.infer<typeof createNovedadSchema>
export type UpdateNovedadStatusInput = z.infer<typeof updateNovedadStatusSchema>
