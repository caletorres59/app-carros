import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { listDrivers } from '@/lib/services/drivers'

export async function GET() {
  try {
    await requireCan('drivers:read')
    const drivers = await listDrivers()
    return NextResponse.json(
      drivers.map((d) => ({
        id: d.id,
        name: `${d.firstName} ${d.lastName}`.trim(),
        status: d.status,
      })),
    )
  } catch (e) {
    return apiError(e)
  }
}
