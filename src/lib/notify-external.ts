import { env } from '@/lib/env'
import { db } from '@/lib/db'

// Envío de avisos por canales EXTERNOS (email / WhatsApp) además del in-app.
// Fase A: normalmente no hay canal configurado → no-op silencioso. En cuanto se
// setean las variables de entorno (RESEND_API_KEY+MAIL_FROM o WHATSAPP_API_URL+
// WHATSAPP_API_TOKEN) los avisos empiezan a salir sin tocar el resto del código.
//
// Nunca lanza: un fallo de envío no puede tumbar la operación que lo originó.

export interface ExternalAviso {
  type: string // payment.received | novedad.created | doc.expiring | payment.overdue
  title: string // línea corta, ya formateada en español
  body?: string // detalle opcional
  href?: string // ruta relativa dentro de la app
}

interface DispatchResult {
  email: number // destinatarios a los que se envió email
  whatsapp: number // destinatarios a los que se envió WhatsApp
  skipped: boolean // true si no hay ningún canal configurado
}

const APP_URL = env.NEXTAUTH_URL.replace(/\/$/, '')

async function ownerAdminContacts() {
  const users = await db.user.findMany({
    where: { role: { in: ['OWNER', 'ADMIN'] }, isActive: true },
    select: { email: true, role: true },
  })
  const phoneByRole: Record<string, string | undefined> = {
    OWNER: env.OWNER_PHONE,
    ADMIN: env.ADMIN_PHONE,
  }
  return users.map((u) => ({ email: u.email, phone: phoneByRole[u.role] }))
}

async function sendEmail(to: string[], aviso: ExternalAviso): Promise<number> {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || to.length === 0) return 0
  const link = aviso.href ? `\n\n${APP_URL}${aviso.href}` : ''
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to,
      subject: aviso.title,
      text: `${aviso.body ?? aviso.title}${link}`,
    }),
  })
  return res.ok ? to.length : 0
}

async function sendWhatsApp(phones: string[], aviso: ExternalAviso): Promise<number> {
  if (!env.WHATSAPP_API_URL || !env.WHATSAPP_API_TOKEN || phones.length === 0) return 0
  const link = aviso.href ? ` ${APP_URL}${aviso.href}` : ''
  const text = `${aviso.title}${aviso.body ? `\n${aviso.body}` : ''}${link}`
  let sent = 0
  for (const to of phones) {
    const res = await fetch(env.WHATSAPP_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: to.replace(/[^\d+]/g, ''),
        type: 'text',
        text: { body: text },
      }),
    })
    if (res.ok) sent++
  }
  return sent
}

/** Despacha un aviso a owner/admin por los canales externos configurados. */
export async function sendExternalAviso(aviso: ExternalAviso): Promise<DispatchResult> {
  const hasEmail = Boolean(env.RESEND_API_KEY && env.MAIL_FROM)
  const hasWhatsApp = Boolean(env.WHATSAPP_API_URL && env.WHATSAPP_API_TOKEN)
  if (!hasEmail && !hasWhatsApp) return { email: 0, whatsapp: 0, skipped: true }

  try {
    const contacts = await ownerAdminContacts()
    const [email, whatsapp] = await Promise.all([
      hasEmail ? sendEmail(contacts.map((c) => c.email), aviso) : Promise.resolve(0),
      hasWhatsApp
        ? sendWhatsApp(
            contacts.map((c) => c.phone).filter((p): p is string => Boolean(p)),
            aviso,
          )
        : Promise.resolve(0),
    ])
    return { email, whatsapp, skipped: false }
  } catch {
    return { email: 0, whatsapp: 0, skipped: false }
  }
}
