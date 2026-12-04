import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { AppError } from '@/domain/errors'
import { getDocument, updateDocument, softDeleteDocument } from '@/lib/services/documents'
import { updateDocumentSchema } from '@/lib/validators/documents'

interface Params {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, { params }: Params) {
  try {
    await requireCan('documents:read')
    const { id } = await params
    const doc = await getDocument(id)
    if (!doc) throw AppError.notFound('Documento no encontrado')
    return NextResponse.json(doc)
  } catch (e) {
    return apiError(e)
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const session = await requireCan('documents:write')
    const { id } = await params
    const patch = updateDocumentSchema.parse(await readJson(req))
    await updateDocument(id, patch, session.user.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const session = await requireCan('documents:write')
    const { id } = await params
    await softDeleteDocument(id, session.user.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}
