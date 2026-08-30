import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { generateWeeklyCharges } from '@/lib/services/charges'
import { generateChargesSchema } from '@/lib/validators/charges'

export async function POST(req: Request) {
  try {
    await requireCan('charges:manage')
    const input = generateChargesSchema.parse(await readJson(req).catch(() => ({})))
    const result = await generateWeeklyCharges({ vehicleId: input.vehicleId })
    return NextResponse.json(result)
  } catch (e) {
    return apiError(e)
  }
}
