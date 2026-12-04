import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { updateVehicle } from '@/lib/services/vehicles'
import { updateVehicleSchema } from '@/lib/validators/vehicles'

interface Params {
  params: Promise<{ id: string }>
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireCan('vehicles:write')
    const { id } = await params
    const input = updateVehicleSchema.parse(await readJson(req))
    const vehicle = await updateVehicle(id, input, session.user.id)
    return NextResponse.json(vehicle)
  } catch (e) {
    return apiError(e)
  }
}
