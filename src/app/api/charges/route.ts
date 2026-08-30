import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { AppError } from '@/domain/errors'
import { db } from '@/lib/db'
import { getCharge } from '@/lib/services/charges'
import { parseCalendarDate, isoWeekStart } from '@/domain/date'

// GET /api/charges?vehicleId=&weekStart=YYYY-MM-DD
// Devuelve la cuota de la semana para la asignación vigente del vehículo
// (para que el form de pago sepa cuánto falta). null si no hay cuota todavía.
export async function GET(req: NextRequest) {
  try {
    await requireCan('payments:read')
    const { searchParams } = req.nextUrl
    const vehicleId = searchParams.get('vehicleId')
    const weekStartParam = searchParams.get('weekStart')
    if (!vehicleId || !weekStartParam) throw AppError.validation('Faltan vehicleId y weekStart')

    const assignment = await db.vehicleAssignment.findFirst({
      where: { vehicleId, isCurrent: true },
      select: { id: true, weeklyRate: true, driver: { select: { firstName: true, lastName: true } } },
    })
    if (!assignment) return NextResponse.json({ assignment: null })

    const weekStart = isoWeekStart(parseCalendarDate(weekStartParam))
    const charge = await getCharge(assignment.id, weekStart)
    return NextResponse.json({
      assignment: {
        weeklyRate: assignment.weeklyRate,
        conductor: assignment.driver
          ? `${assignment.driver.firstName} ${assignment.driver.lastName}`.trim()
          : null,
      },
      charge: charge
        ? { amountDue: charge.amountDue, amountPaid: charge.amountPaid, falta: charge.amountDue - charge.amountPaid }
        : null,
    })
  } catch (e) {
    return apiError(e)
  }
}
