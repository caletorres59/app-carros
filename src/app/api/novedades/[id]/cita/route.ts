import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { setAppointment } from '@/lib/services/novedades'
import { appointmentSchema } from '@/lib/validators/taller'

interface Params {
  params: Promise<{ id: string }>
}

// PATCH /api/novedades/[id]/cita — el mecánico (u owner/admin) escribe el
// diagnóstico y agenda la cita en el taller.
export async function PATCH(req: Request, { params }: Params) {
  try {
    const session = await requireCan('novedades:appointment')
    const { id } = await params
    const input = appointmentSchema.parse(await readJson(req))
    const novedad = await setAppointment(id, input, session)
    return NextResponse.json(novedad)
  } catch (e) {
    return apiError(e)
  }
}
