import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { uploadFiles } from '@/lib/upload'

export async function POST(req: Request) {
  try {
    const session = await requireCan('contracts:manage')
    const keys = await uploadFiles(req, {
      folder: 'contratos',
      userId: session.user.id,
      maxFiles: 1,
      allowPdf: true,
    })
    return NextResponse.json({ documentKey: keys[0] }, { status: 201 })
  } catch (e) {
    return apiError(e)
  }
}
