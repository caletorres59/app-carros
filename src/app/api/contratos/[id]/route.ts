import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { AppError } from '@/domain/errors'
import { getContract, updateContract } from '@/lib/services/contracts'
import { updateContractSchema } from '@/lib/validators/contracts'

interface Params {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, { params }: Params) {
  try {
    await requireCan('contracts:read')
    const { id } = await params
    const contract = await getContract(id)
    if (!contract) throw AppError.notFound('Contrato no encontrado')
    return NextResponse.json(contract)
  } catch (e) {
    return apiError(e)
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const session = await requireCan('contracts:manage')
    const { id } = await params
    const patch = updateContractSchema.parse(await readJson(req))
    await updateContract(id, patch, session.user.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}
