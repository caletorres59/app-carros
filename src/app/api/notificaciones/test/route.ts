import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { sendWhatsAppGroup, whatsAppConfigured } from '@/lib/notify-external'
import { formatDate } from '@/lib/utils'

// Envía un mensaje de prueba al grupo de WhatsApp (Green-API). Solo OWNER/ADMIN.
export async function POST() {
  try {
    await requireCan('charges:manage')
    if (!whatsAppConfigured()) {
      return NextResponse.json({ ok: true, sent: false, configured: false })
    }
    const sent = await sendWhatsAppGroup(
      `✅ Mensaje de prueba de FlotaManager · ${formatDate(new Date())}\nSi lees esto, los avisos al grupo están funcionando.`,
    )
    return NextResponse.json({ ok: true, sent, configured: true })
  } catch (e) {
    return apiError(e)
  }
}
