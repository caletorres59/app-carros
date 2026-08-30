import { NextResponse } from 'next/server'
import { requireSession } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { listMine, markAllRead } from '@/lib/services/notifications'

export async function GET() {
  try {
    const session = await requireSession()
    return NextResponse.json(await listMine(session.user.id))
  } catch (e) {
    return apiError(e)
  }
}

// PATCH sin id = marcar todas como leídas
export async function PATCH() {
  try {
    const session = await requireSession()
    await markAllRead(session.user.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}
