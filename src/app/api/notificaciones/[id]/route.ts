import { NextResponse } from 'next/server'
import { requireSession } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { markRead } from '@/lib/services/notifications'

interface Params {
  params: Promise<{ id: string }>
}

export async function PATCH(_req: Request, { params }: Params) {
  try {
    const session = await requireSession()
    const { id } = await params
    await markRead(id, session.user.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}
