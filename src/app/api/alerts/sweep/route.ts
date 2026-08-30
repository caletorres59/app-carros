import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { runAlertSweep } from '@/lib/services/alerts'
import { env } from '@/lib/env'

// Barrido de alertas (P7): SOAT/tecno por vencer + cuotas en mora → avisos in-app.
//
// Se dispara de dos formas:
//   • Cron (Vercel Cron / GitHub Action): header `Authorization: Bearer <CRON_SECRET>`.
//   • Manual desde la app: sesión OWNER/ADMIN.
// Si CRON_SECRET no está seteado, solo funciona la vía con sesión.

async function handle(req: NextRequest) {
  const auth = req.headers.get('authorization')
  const viaCron = Boolean(env.CRON_SECRET && auth === `Bearer ${env.CRON_SECRET}`)
  if (!viaCron) {
    await requireCan('charges:manage')
  }
  const result = await runAlertSweep()
  return NextResponse.json({ ok: true, ...result })
}

export async function POST(req: NextRequest) {
  try {
    return await handle(req)
  } catch (e) {
    return apiError(e)
  }
}

// Vercel Cron llama con GET.
export async function GET(req: NextRequest) {
  try {
    return await handle(req)
  } catch (e) {
    return apiError(e)
  }
}
