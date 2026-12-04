import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { getNovedad, updateStatus } from '@/lib/services/novedades'
import { updateNovedadStatusSchema } from '@/lib/validators/novedades'
import { AppError } from '@/domain/errors'

interface Params {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, { params }: Params) {
  try {
    const session = await requireCan('novedades:read')
    const { id } = await params
    const novedad = await getNovedad(id, session)
    if (!novedad) throw AppError.notFound('Novedad no encontrada')
    return NextResponse.json(novedad)
  } catch (e) {
    return apiError(e)
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const session = await requireCan('novedades:resolve')
    const { id } = await params
    const input = updateNovedadStatusSchema.parse(await readJson(req))
    const novedad = await updateStatus(id, input, session)
    return NextResponse.json(novedad)
  } catch (e) {
    return apiError(e)
  }
}
