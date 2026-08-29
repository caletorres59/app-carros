import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { listTransactions, createTransaction } from '@/lib/services/transactions'
import { toErrorResponse } from '@/domain/errors'
import type { TxKind } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (session.user.role === 'DRIVER') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const { searchParams } = req.nextUrl
  const data = await listTransactions({
    vehicleId: searchParams.get('vehicleId') ?? undefined,
    kind: (searchParams.get('kind') as TxKind | null) ?? undefined,
    month: searchParams.get('month') ?? undefined,
    take: 200,
  })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (session.user.role === 'DRIVER') return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  try {
    const body = await req.json()
    const tx = await createTransaction({
      vehicleId: body.vehicleId,
      date: body.date,
      kind: body.kind,
      amount: Number(body.amount),
      pendingAmount: Number(body.pendingAmount) || 0,
      category: body.category || null,
      odometerKm: body.km ? Number(body.km) : null,
      notes: body.notes || null,
      createdById: session.user.id,
    })
    return NextResponse.json(tx, { status: 201 })
  } catch (e) {
    const { status, message } = toErrorResponse(e)
    return NextResponse.json({ error: message }, { status })
  }
}
