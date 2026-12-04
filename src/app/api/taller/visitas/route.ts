import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { registerWorkshopVisit } from '@/lib/services/taller'
import { workshopVisitSchema } from '@/lib/validators/taller'

// POST /api/taller/visitas — registra un trabajo de taller (mecánico / owner / admin).
export async function POST(req: Request) {
  try {
    const session = await requireCan('maintenance:register')
    const input = workshopVisitSchema.parse(await readJson(req))
    const tx = await registerWorkshopVisit(input, session.user.id)
    return NextResponse.json(tx, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
