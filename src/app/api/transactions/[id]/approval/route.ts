import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { decideApproval } from '@/lib/services/approvals'
import { approvalDecisionSchema } from '@/lib/validators/charges'

interface Params {
  params: Promise<{ id: string }>
}

// POST /api/transactions/[id]/approval — el dueño aprueba o rechaza un descuento
// a la cuota que registró la administradora.
export async function POST(req: Request, { params }: Params) {
  try {
    const session = await requireCan('approvals:decide')
    const { id } = await params
    const input = approvalDecisionSchema.parse(await readJson(req))
    await decideApproval(id, input.decision, session.user.id, input.reason)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}
