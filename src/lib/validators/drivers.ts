import { z } from 'zod'

export const createDriverAccessSchema = z.object({
  email: z.string().email('Email inválido'),
  tempPassword: z.string().min(8, 'La contraseña temporal debe tener al menos 8 caracteres').max(100),
})

export type CreateDriverAccessInput = z.infer<typeof createDriverAccessSchema>
