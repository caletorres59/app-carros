import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { AppError } from '@/domain/errors'
import { storage, storageKey } from '@/lib/storage'

const MAX_FILES = 4
const MAX_BYTES = 8 * 1024 * 1024

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
}

export async function POST(req: Request) {
  try {
    const session = await requireCan('novedades:report')
    const form = await req.formData().catch(() => {
      throw AppError.validation('Se esperaba un formulario con archivos')
    })
    const files = form.getAll('files').filter((f): f is File => f instanceof File)
    if (files.length === 0) throw AppError.validation('No se enviaron fotos')
    if (files.length > MAX_FILES) throw AppError.validation(`Máximo ${MAX_FILES} fotos`)

    const store = await storage()
    const keys: string[] = []
    const stamp = Date.now()
    for (const [i, file] of files.entries()) {
      if (!file.type.startsWith('image/')) throw AppError.validation('Solo se permiten imágenes')
      if (file.size > MAX_BYTES) throw AppError.validation('Cada foto debe pesar menos de 8 MB')
      const buf = Buffer.from(await file.arrayBuffer())
      const key = storageKey('novedades', session.user.id, `${stamp}-${i}.${EXT[file.type] ?? 'jpg'}`)
      await store.putObject(key, buf, file.type)
      keys.push(key)
    }
    return NextResponse.json({ photoKeys: keys }, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
