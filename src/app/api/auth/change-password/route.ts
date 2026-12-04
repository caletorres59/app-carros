import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requireSession } from '@/lib/auth/policy'
import { readJson, apiError } from '@/lib/api'
import { AppError } from '@/domain/errors'
import { writeAudit } from '@/lib/audit'

const schema = z.object({
  actual: z.string().optional(),
  nueva: z.string().min(8, 'La contraseña nueva debe tener al menos 8 caracteres').max(100),
})

export async function POST(req: Request) {
  try {
    const session = await requireSession()
    const { actual, nueva } = schema.parse(await readJson(req))

    const user = await db.user.findUnique({ where: { id: session.user.id } })
    if (!user) throw AppError.notFound('Usuario no encontrado')

    // Si no está forzado a cambiarla, hay que confirmar la actual.
    if (!user.mustChangePassword) {
      if (!actual) throw AppError.validation('Ingresa tu contraseña actual')
      const ok = await bcrypt.compare(actual, user.passwordHash)
      if (!ok) throw AppError.validation('La contraseña actual no es correcta')
    }

    const sameAsOld = await bcrypt.compare(nueva, user.passwordHash)
    if (sameAsOld) throw AppError.validation('La contraseña nueva debe ser distinta a la actual')

    await db.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(nueva, 10), mustChangePassword: false },
    })
    await writeAudit({ actorId: user.id, action: 'user.change_password', entity: 'User', entityId: user.id })

    return NextResponse.json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}
