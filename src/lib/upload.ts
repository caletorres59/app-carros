import { AppError } from '@/domain/errors'
import { storage, storageKey } from '@/lib/storage'

// Helper compartido para subir archivos desde un form multipart a Storage.
// Lo usan las rutas de comprobantes de pago y facturas (y podría usarlo novedades).

const MAX_BYTES = 8 * 1024 * 1024

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'application/pdf': 'pdf',
}

interface Opts {
  folder: string
  userId: string
  maxFiles?: number
  allowPdf?: boolean
  /** Nombre del campo del FormData a leer. Default: 'files'. */
  field?: string
  /** Si es true, no lanza cuando no hay archivos: devuelve []. */
  optional?: boolean
}

/** Sube los archivos del campo `files` (o `opts.field`) de un FormData y devuelve sus storage keys. */
export async function uploadFiles(req: Request | FormData, opts: Opts): Promise<string[]> {
  const { folder, userId, maxFiles = 4, allowPdf = false, field = 'files', optional = false } = opts
  const form =
    req instanceof FormData
      ? req
      : await req.formData().catch(() => {
          throw AppError.validation('Se esperaba un formulario con archivos')
        })
  const files = form.getAll(field).filter((f): f is File => f instanceof File)
  if (files.length === 0) {
    if (optional) return []
    throw AppError.validation('No se enviaron archivos')
  }
  if (files.length > maxFiles) throw AppError.validation(`Máximo ${maxFiles} archivo(s)`)

  const store = await storage()
  const stamp = Date.now()
  const keys: string[] = []
  for (const [i, file] of files.entries()) {
    const okType = file.type.startsWith('image/') || (allowPdf && file.type === 'application/pdf')
    if (!okType) {
      throw AppError.validation(allowPdf ? 'Solo se permiten imágenes o PDF' : 'Solo se permiten imágenes')
    }
    if (file.size > MAX_BYTES) throw AppError.validation('Cada archivo debe pesar menos de 8 MB')
    const buf = Buffer.from(await file.arrayBuffer())
    const key = storageKey(folder, userId, `${stamp}-${i}.${EXT[file.type] ?? 'bin'}`)
    await store.putObject(key, buf, file.type)
    keys.push(key)
  }
  return keys
}
