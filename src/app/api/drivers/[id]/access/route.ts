import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { createDriverAccess } from '@/lib/services/drivers'

interface Params {
  params: Promise<{ id: string }>
}

export async function POST(_req: Request, { params }: Params) {
  try {
    const session = await requireCan('drivers:manage')
    const { id } = await params
    const result = await createDriverAccess(id, session.user.id)
    return NextResponse.json(result, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
