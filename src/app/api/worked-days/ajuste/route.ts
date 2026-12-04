import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { applyWeekAdjustment } from '@/lib/services/worked-days'
import { weekAdjustSchema } from '@/lib/validators/worked-days'

export async function POST(req: Request) {
  try {
    const session = await requireCan('workedDays:write')
    const { vehicleId, weekStart } = weekAdjustSchema.parse(await readJson(req))
    const res = await applyWeekAdjustment(vehicleId, weekStart, session.user.id)
    return NextResponse.json(res, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
