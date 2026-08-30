import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { AppError } from '@/domain/errors'
import { linkTransactions, unlinkTransaction } from '@/lib/services/documents'
import { linkTransactionsSchema } from '@/lib/validators/documents'

interface Params {
  params: Promise<{ id: string }>
}

export async function POST(req: Request, { params }: Params) {
  try {
    const session = await requireCan('documents:write')
    const { id } = await params
    const { transactionIds } = linkTransactionsSchema.parse(await readJson(req))
    await linkTransactions(id, transactionIds, session.user.id)
    return NextResponse.json({ ok: true }, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const session = await requireCan('documents:write')
    const { id } = await params
    const transactionId = req.nextUrl.searchParams.get('transactionId')
    if (!transactionId) throw AppError.validation('Falta transactionId')
    await unlinkTransaction(id, transactionId, session.user.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}
