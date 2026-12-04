import { NextResponse } from 'next/server'
import { AppError, toErrorResponse } from '@/domain/errors'

// Helpers para las API routes: parseo de body y respuesta de error consistente.

/** Parsea el body JSON de un Request; lanza AppError.validation si no es JSON válido. */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    throw AppError.validation('El cuerpo de la petición no es JSON válido')
  }
}

/** Convierte cualquier error (AppError, ZodError, …) en una NextResponse JSON. */
export function apiError(e: unknown): NextResponse {
  const { status, message } = toErrorResponse(e)
  return NextResponse.json({ error: message }, { status })
}
