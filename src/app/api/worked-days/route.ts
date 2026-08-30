import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { getMonthMatrix, setWorkedDay, deleteWorkedDay } from '@/lib/services/worked-days'
import { setWorkedDaySchema, deleteWorkedDaySchema } from '@/lib/validators/worked-days'

export async function GET(req: NextRequest) {
  try {
    await requireCan('workedDays:read')
    const month = req.nextUrl.searchParams.get('month') // "2026-08"
    const now = new Date()
    let [y, m] = month?.split('-').map(Number) ?? []
    if (!y || !m) {
      y = now.getUTCFullYear()
      m = now.getUTCMonth() + 1
    }
    return NextResponse.json(await getMonthMatrix(y, m))
  } catch (e) {
    return apiError(e)
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requireCan('workedDays:write')
    const input = setWorkedDaySchema.parse(await readJson(req))
    await setWorkedDay(input, session.user.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireCan('workedDays:write')
    const input = deleteWorkedDaySchema.parse(await readJson(req))
    await deleteWorkedDay(input, session.user.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}
