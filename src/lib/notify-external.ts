import { env } from '@/lib/env'
import { db } from '@/lib/db'

// Envío de avisos por canales EXTERNOS además del in-app:
//   • Email (Resend)          → a los correos de owner/admin, si RESEND_API_KEY + MAIL_FROM.
//   • WhatsApp (Green-API)     → a UN grupo existente, si GREENAPI_ID_INSTANCE +
//                                GREENAPI_API_TOKEN + GREENAPI_GROUP_CHAT_ID.
//
// Green-API usa el protocolo de WhatsApp Web (no la API oficial de Meta, que no
// envía a grupos). El número se vincula una vez escaneando un QR en el panel de
// Green-API. Ver DEPLOY.md.
//
// Fase A: normalmente no hay canal configurado → no-op silencioso. Nunca lanza:
// un fallo de envío no puede tumbar la operación que lo originó.

export interface ExternalAviso {
  type: string // payment.received | novedad.created | doc.expiring | payment.overdue | …
  title: string // línea corta, ya formateada en español
  body?: string // detalle opcional
  href?: string // ruta relativa dentro de la app
}

interface DispatchResult {
  email: number // destinatarios a los que se envió email
  whatsapp: boolean // true si se envió el mensaje al grupo
  skipped: boolean // true si no hay ningún canal configurado
}

const APP_URL = env.NEXTAUTH_URL.replace(/\/$/, '')

// Tipos que, por defecto, se empujan al grupo de WhatsApp (todos van a owner/admin).
// Se puede acotar con la env var NOTIFY_WHATSAPP_EVENTS (CSV).
const DEFAULT_WHATSAPP_EVENTS = new Set([
  'payment.received',
  'payment.overdue',
  'doc.expiring',
  'novedad.created',
  'cita.taller',
  'aprobacion.pendiente',
  'gasto.aprobado',
])

const EMOJI: Record<string, string> = {
  'payment.received': '🟢',
  'payment.overdue': '🔴',
  'doc.expiring': '⚠️',
  'novedad.created': '🛠️',
  'cita.taller': '📅',
  'aprobacion.pendiente': '⏳',
  'aprobacion.resuelta': '✅',
  'gasto.aprobado': '🧾',
}

function shouldPushWhatsApp(type: string): boolean {
  const csv = env.NOTIFY_WHATSAPP_EVENTS?.trim()
  if (csv) return csv.split(',').map((s) => s.trim()).includes(type)
  return DEFAULT_WHATSAPP_EVENTS.has(type)
}

/** Texto plano para el grupo: emoji + título + detalle + enlace. */
export function formatWhatsAppText(aviso: ExternalAviso): string {
  const emoji = EMOJI[aviso.type] ?? '🔔'
  const lines = [`${emoji} ${aviso.title}`]
  if (aviso.body) lines.push(aviso.body)
  if (aviso.href) lines.push(`${APP_URL}${aviso.href}`)
  return lines.join('\n')
}

async function ownerAdminEmails(): Promise<string[]> {
  const users = await db.user.findMany({
    where: { role: { in: ['OWNER', 'ADMIN'] }, isActive: true },
    select: { email: true },
  })
  return users.map((u) => u.email).filter(Boolean)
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

export function whatsAppConfigured(): boolean {
  return Boolean(
    env.GREENAPI_ID_INSTANCE && env.GREENAPI_API_TOKEN && env.GREENAPI_GROUP_CHAT_ID,
  )
}

/** Envía un texto al grupo de WhatsApp vía Green-API. Nunca lanza. */
export async function sendWhatsAppGroup(text: string): Promise<boolean> {
  if (!whatsAppConfigured()) return false
  try {
    const url = `https://api.green-api.com/waInstance${env.GREENAPI_ID_INSTANCE}/sendMessage/${env.GREENAPI_API_TOKEN}`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId: env.GREENAPI_GROUP_CHAT_ID, message: text }),
    })
    return res.ok
  } catch {
    return false
  }
}

/** Despacha un aviso por los canales externos configurados. */
export async function sendExternalAviso(aviso: ExternalAviso): Promise<DispatchResult> {
  const hasEmail = Boolean(env.RESEND_API_KEY && env.MAIL_FROM)
  const hasWhatsApp = whatsAppConfigured()
  if (!hasEmail && !hasWhatsApp) return { email: 0, whatsapp: false, skipped: true }

  try {
    const [email, whatsapp] = await Promise.all([
      hasEmail ? sendEmail(await ownerAdminEmails(), aviso) : Promise.resolve(0),
      hasWhatsApp && shouldPushWhatsApp(aviso.type)
        ? sendWhatsAppGroup(formatWhatsAppText(aviso))
        : Promise.resolve(false),
    ])
    return { email, whatsapp, skipped: false }
  } catch {
    return { email: 0, whatsapp: false, skipped: false }
  }
}
