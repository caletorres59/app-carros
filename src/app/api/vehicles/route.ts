import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const vehicles = await db.vehicle.findMany({
    orderBy: { alias: 'asc' },
  })

  return NextResponse.json(vehicles)
}
