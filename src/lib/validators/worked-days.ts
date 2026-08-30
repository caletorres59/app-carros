import { z } from 'zod'

const STATUS = ['WORKED', 'NOT_WORKED', 'WORKSHOP', 'HOLIDAY'] as const

export const setWorkedDaySchema = z.object({
  vehicleId: z.string().min(1, 'Falta el vehículo'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)'),
  status: z.enum(STATUS),
  notes: z.string().trim().max(500).nullish(),
})
export type SetWorkedDayInput = z.infer<typeof setWorkedDaySchema>

export const deleteWorkedDaySchema = z.object({
  vehicleId: z.string().min(1, 'Falta el vehículo'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)'),
})
export type DeleteWorkedDayInput = z.infer<typeof deleteWorkedDaySchema>

export const weekAdjustSchema = z.object({
  vehicleId: z.string().min(1),
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Semana inválida'),
})
export type WeekAdjustInput = z.infer<typeof weekAdjustSchema>
