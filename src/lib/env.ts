// Validación de variables de entorno. Falla explícito en desarrollo si falta algo crítico.

function required(key: string): string {
  const val = process.env[key]
  if (!val) {
    throw new Error(
      `Variable de entorno faltante: ${key}. Revisa .env.local (ver .env.example).`
    )
  }
  return val
}

function optional(key: string): string | undefined {
  return process.env[key] || undefined
}

export const env = {
  DATABASE_URL: required('DATABASE_URL'),
  DIRECT_URL: required('DIRECT_URL'),

  NEXTAUTH_SECRET: required('NEXTAUTH_SECRET'),
  NEXTAUTH_URL: required('NEXTAUTH_URL'),

  SUPABASE_URL: required('SUPABASE_URL'),
  SUPABASE_SECRET_KEY: required('SUPABASE_SECRET_KEY'),
  SUPABASE_STORAGE_BUCKET: process.env.SUPABASE_STORAGE_BUCKET || 'flota',

  STORAGE_DRIVER: (process.env.STORAGE_DRIVER || 'supabase') as 'supabase' | 'local',

  OWNER_EMAIL: required('OWNER_EMAIL'),
  ADMIN_EMAIL: required('ADMIN_EMAIL'),

  RESEND_API_KEY: optional('RESEND_API_KEY'),
  MAIL_FROM: optional('MAIL_FROM'),

  // Secreto para disparar el barrido de alertas desde un cron (Vercel Cron, etc.).
  // Si no está seteado, el endpoint /api/alerts/sweep solo acepta sesión OWNER/ADMIN.
  CRON_SECRET: optional('CRON_SECRET'),

  // WhatsApp (Green-API) — empuje de avisos de owner/admin a un grupo existente.
  // Sin estas variables, los avisos quedan solo in-app (+ email si hay Resend).
  GREENAPI_ID_INSTANCE: optional('GREENAPI_ID_INSTANCE'),
  GREENAPI_API_TOKEN: optional('GREENAPI_API_TOKEN'),
  GREENAPI_GROUP_CHAT_ID: optional('GREENAPI_GROUP_CHAT_ID'), // ej. 120363XXXXXXXX@g.us
  // CSV de tipos de aviso que se empujan al grupo. Vacío = todos los de owner/admin.
  NOTIFY_WHATSAPP_EVENTS: optional('NOTIFY_WHATSAPP_EVENTS'),
}
