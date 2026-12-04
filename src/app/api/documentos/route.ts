import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { listDocuments, createDocument } from '@/lib/services/documents'
import { createDocumentSchema } from '@/lib/validators/documents'
import type { DocKind } from '@prisma/client'

export async function GET(req: NextRequest) {
  try {
    await requireCan('documents:read')
    const { searchParams } = req.nextUrl
    return NextResponse.json(
      await listDocuments({
        kind: (searchParams.get('kind') as DocKind | null) ?? undefined,
        vehicleId: searchParams.get('vehicleId') ?? undefined,
        driverId: searchParams.get('driverId') ?? undefined,
        month: searchParams.get('month') ?? undefined,
        sinFactura: searchParams.get('sinFactura') === '1',
      }),
    )
  } catch (e) {
    return apiError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireCan('documents:write')
    const input = createDocumentSchema.parse(await readJson(req))
    const doc = await createDocument({ ...input, uploadedById: session.user.id })
    return NextResponse.json({ id: doc.id }, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
