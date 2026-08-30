import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { createDriverAccess } from '@/lib/services/drivers'
import { createDriverAccessSchema } from '@/lib/validators/drivers'

interface Params {
  params: Promise<{ id: string }>
}

export async function POST(req: Request, { params }: Params) {
  try {
    const session = await requireCan('drivers:manage')
    const { id } = await params
    const input = createDriverAccessSchema.parse(await readJson(req))
    const result = await createDriverAccess(id, input, session.user.id)
    return NextResponse.json(result, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
