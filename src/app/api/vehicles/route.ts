import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { listVehicles } from '@/lib/services/vehicles'

export async function GET() {
  try {
    await requireCan('vehicles:read')
    const vehicles = await listVehicles()
    return NextResponse.json(
      vehicles.map((v) => ({ id: v.id, plate: v.plate, alias: v.alias, status: v.status }))
    )
  } catch (e) {
    return apiError(e)
  }
}
