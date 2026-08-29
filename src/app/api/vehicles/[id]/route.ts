import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { updateVehicle } from '@/lib/services/vehicles'
import { toErrorResponse } from '@/domain/errors'

interface Params {
  params: Promise<{ id: string }>
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (session.user.role === 'DRIVER') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  try {
    const { id } = await params
    const body = await req.json()
    const vehicle = await updateVehicle(id, {
      status: body.status,
      currentKm: body.currentKm,
      soatExpiry: body.soatExpiry,
      tecnoExpiry: body.tecnoExpiry,
      notes: body.notes,
    })
    return NextResponse.json(vehicle)
  } catch (e) {
    const { status, message } = toErrorResponse(e)
    return NextResponse.json({ error: message }, { status })
  }
}
