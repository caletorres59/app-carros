import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { createPayment, listPayments } from '@/lib/services/payments'
import { createPaymentSchema } from '@/lib/validators/payments'

export async function GET(req: NextRequest) {
  try {
    await requireCan('payments:read')
    const { searchParams } = req.nextUrl
    return NextResponse.json(
      await listPayments({
        vehicleId: searchParams.get('vehicleId') ?? undefined,
        driverId: searchParams.get('driverId') ?? undefined,
        month: searchParams.get('month') ?? undefined,
      }),
    )
  } catch (e) {
    return apiError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireCan('payments:write')
    const input = createPaymentSchema.parse(await readJson(req))
    const tx = await createPayment({ ...input, createdById: session.user.id })
    return NextResponse.json({ id: tx.id }, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
