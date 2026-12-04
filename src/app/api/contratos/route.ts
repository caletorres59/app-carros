import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { listContracts, createContract } from '@/lib/services/contracts'
import { createContractSchema } from '@/lib/validators/contracts'
import type { ContractStatus } from '@prisma/client'

export async function GET(req: NextRequest) {
  try {
    await requireCan('contracts:read')
    const { searchParams } = req.nextUrl
    return NextResponse.json(
      await listContracts({
        driverId: searchParams.get('driverId') ?? undefined,
        status: (searchParams.get('status') as ContractStatus | null) ?? undefined,
      }),
    )
  } catch (e) {
    return apiError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireCan('contracts:manage')
    const input = createContractSchema.parse(await readJson(req))
    const contract = await createContract({ ...input, actorId: session.user.id })
    return NextResponse.json({ id: contract.id }, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
