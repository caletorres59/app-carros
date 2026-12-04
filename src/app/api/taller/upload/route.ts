import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { AppError } from '@/domain/errors'
import { uploadFiles } from '@/lib/upload'

// POST /api/taller/upload — sube la factura (campo `invoice`, opc.) y las fotos
// del trabajo (campo `photos`, hasta 4). Devuelve { invoiceKey?, photoKeys[] }.
export async function POST(req: Request) {
  try {
    const session = await requireCan('maintenance:register')
    const form = await req.formData().catch(() => {
      throw AppError.validation('Se esperaba un formulario con archivos')
    })
    const [invoiceKeys, photoKeys] = await Promise.all([
      uploadFiles(form, {
        folder: 'taller/facturas',
        userId: session.user.id,
        field: 'invoice',
        maxFiles: 1,
        allowPdf: true,
        optional: true,
      }),
      uploadFiles(form, {
        folder: 'taller/fotos',
        userId: session.user.id,
        field: 'photos',
        maxFiles: 4,
        optional: true,
      }),
    ])
    return NextResponse.json({ invoiceKey: invoiceKeys[0] ?? null, photoKeys }, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
