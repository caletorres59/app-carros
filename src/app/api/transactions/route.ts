import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const vehicleId = searchParams.get('vehicleId')
  const type      = searchParams.get('type')
  const month     = searchParams.get('month') // formato: "2026-04"

  const where: Record<string, unknown> = {}
  if (vehicleId) where.vehicleId = vehicleId
  if (type)      where.type = type
  if (month) {
    const [year, m] = month.split('-').map(Number)
    where.date = {
      gte: new Date(year, m - 1, 1),
      lt:  new Date(year, m, 1),
    }
  }

  const transactions = await db.transaction.findMany({
    where,
    include: { vehicle: { select: { plate: true, alias: true } } },
    orderBy: { date: 'desc' },
    take: 200,
  })

  return NextResponse.json(transactions)
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const body = await req.json()
  const { vehicleId, date, type, subtype, amount, pendingAmount, notes, km } = body

  if (!vehicleId || !date || !type || !amount) {
    return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
  }

  const transaction = await db.transaction.create({
    data: {
      vehicleId,
      date:          new Date(date),
      type,
      subtype:       subtype || null,
      amount:        Number(amount),
      pendingAmount: Number(pendingAmount) || 0,
      notes:         notes || null,
      km:            km ? Number(km) : null,
      createdBy:     session.user?.name ?? null,
    },
    include: { vehicle: { select: { plate: true, alias: true } } },
  })

  return NextResponse.json(transaction, { status: 201 })
}
