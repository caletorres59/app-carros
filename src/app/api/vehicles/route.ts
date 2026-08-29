import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { listVehicles } from '@/lib/services/vehicles'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (session.user.role === 'DRIVER') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const vehicles = await listVehicles()
  return NextResponse.json(
    vehicles.map((v) => ({ id: v.id, plate: v.plate, alias: v.alias, status: v.status }))
  )
}
