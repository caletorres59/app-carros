import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

interface Params {
  params: Promise<{ id: string }>
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params
  const body = await req.json()

  const { status, currentKm, soatExpiry, tecnoExpiry, notes } = body

  const vehicle = await db.vehicle.update({
    where: { id },
    data: {
      ...(status     !== undefined && { status }),
      ...(currentKm  !== undefined && { currentKm: currentKm ? Number(currentKm) : null }),
      ...(soatExpiry !== undefined && { soatExpiry: soatExpiry ? new Date(soatExpiry) : null }),
      ...(tecnoExpiry !== undefined && { tecnoExpiry: tecnoExpiry ? new Date(tecnoExpiry) : null }),
      ...(notes      !== undefined && { notes: notes || null }),
    },
  })

  return NextResponse.json(vehicle)
}
