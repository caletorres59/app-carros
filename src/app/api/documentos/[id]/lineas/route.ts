import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { addInvoiceLine } from '@/lib/services/documents'
import { invoiceLineSchema } from '@/lib/validators/documents'

interface Params {
  params: Promise<{ id: string }>
}

export async function POST(req: Request, { params }: Params) {
  try {
    const session = await requireCan('documents:write')
    const { id } = await params
    const input = invoiceLineSchema.parse(await readJson(req))
    const tx = await addInvoiceLine(id, input, session.user.id)
    return NextResponse.json({ id: tx.id }, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
