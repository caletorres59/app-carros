import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { listTransactions, createTransaction } from '@/lib/services/transactions'
import { createTransactionSchema } from '@/lib/validators/transactions'
import type { TxKind } from '@prisma/client'

export async function GET(req: NextRequest) {
  try {
    await requireCan('transactions:read')
    const { searchParams } = req.nextUrl
    const data = await listTransactions({
      vehicleId: searchParams.get('vehicleId') ?? undefined,
      kind: (searchParams.get('kind') as TxKind | null) ?? undefined,
      month: searchParams.get('month') ?? undefined,
      sinFactura: searchParams.get('sinFactura') === '1',
      take: 200,
    })
    return NextResponse.json(data)
  } catch (e) {
    return apiError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireCan('transactions:write')
    const input = createTransactionSchema.parse(await readJson(req))
    const tx = await createTransaction({
      ...input,
      createdById: session.user.id,
      createdByRole: session.user.role,
    })
    return NextResponse.json(tx, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
