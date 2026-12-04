import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { addChargeAdjustment } from '@/lib/services/charges'
import { chargeAdjustmentSchema } from '@/lib/validators/charges'

interface Params {
  params: Promise<{ id: string }>
}

export async function POST(req: Request, { params }: Params) {
  try {
    const session = await requireCan('charges:manage')
    const { id } = await params
    const input = chargeAdjustmentSchema.parse(await readJson(req))
    await addChargeAdjustment(id, input, session.user.id)
    return NextResponse.json({ ok: true }, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
