// Manejo de errores consistente (ver CLAUDE.md §5).
// Los servicios de lib/ devuelven Result<T> o lanzan AppError; nunca excepciones sin capturar.

export type Result<T> =
  | { data: T; error: null }
  | { data: null; error: string }

export function ok<T>(data: T): Result<T> {
  return { data, error: null }
}

export function err<T = never>(error: string): Result<T> {
  return { data: null, error }
}

export type AppErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'INTERNAL'

export class AppError extends Error {
  code: AppErrorCode
  status: number

  constructor(code: AppErrorCode, message: string) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.status = STATUS_BY_CODE[code]
  }

  static unauthorized(msg = 'No autorizado') {
    return new AppError('UNAUTHORIZED', msg)
  }
  static forbidden(msg = 'No tienes permiso para esta acción') {
    return new AppError('FORBIDDEN', msg)
  }
  static notFound(msg = 'No encontrado') {
    return new AppError('NOT_FOUND', msg)
  }
  static validation(msg = 'Datos inválidos') {
    return new AppError('VALIDATION', msg)
  }
  static conflict(msg = 'Conflicto con el estado actual') {
    return new AppError('CONFLICT', msg)
  }
  static internal(msg = 'Error interno') {
    return new AppError('INTERNAL', msg)
  }
}

const STATUS_BY_CODE: Record<AppErrorCode, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 400,
  CONFLICT: 409,
  INTERNAL: 500,
}

type ZodLike = { name: string; issues: { message: string; path: (string | number)[] }[] }

function isZodError(e: unknown): e is ZodLike {
  return (
    typeof e === 'object' &&
    e !== null &&
    (e as { name?: string }).name === 'ZodError' &&
    Array.isArray((e as { issues?: unknown }).issues)
  )
}

/** Traduce cualquier error a { status, message } para los route handlers. */
export function toErrorResponse(e: unknown): { status: number; message: string } {
  if (e instanceof AppError) return { status: e.status, message: e.message }
  if (isZodError(e)) {
    const issue = e.issues[0]
    const field = issue?.path?.join('.')
    return { status: 400, message: field ? `${field}: ${issue.message}` : issue.message }
  }
  console.error('[unhandled]', e)
  return { status: 500, message: 'Error interno del servidor' }
}
