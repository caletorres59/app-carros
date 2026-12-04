import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { regenerateMecanicoCode } from '@/lib/services/taller'

// POST /api/mecanico/codigo — el dueño genera un código nuevo para el mecánico.
export async function POST() {
  try {
    const session = await requireCan('mecanico:manage')
    const code = await regenerateMecanicoCode(session.user.id)
    return NextResponse.json({ code })
  } catch (e) {
    return apiError(e)
  }
}
