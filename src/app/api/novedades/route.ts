import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { createNovedad, listInbox, listMine } from '@/lib/services/novedades'
import { createNovedadSchema } from '@/lib/validators/novedades'
import type { NovedadCategory, NovedadStatus } from '@prisma/client'

export async function GET(req: NextRequest) {
  try {
    const session = await requireCan('novedades:read')
    if (session.user.role === 'DRIVER') {
      return NextResponse.json(await listMine(session.user.id))
    }
    const { searchParams } = req.nextUrl
    return NextResponse.json(
      await listInbox({
        status: (searchParams.get('status') as NovedadStatus | null) ?? undefined,
        vehicleId: searchParams.get('vehicleId') ?? undefined,
        category: (searchParams.get('category') as NovedadCategory | null) ?? undefined,
      })
    )
  } catch (e) {
    return apiError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireCan('novedades:report')
    const input = createNovedadSchema.parse(await readJson(req))
    const novedad = await createNovedad({ ...input, reportedById: session.user.id })
    return NextResponse.json({ id: novedad.id }, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
