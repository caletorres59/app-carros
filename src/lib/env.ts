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
  WHATSAPP_API_URL: optional('WHATSAPP_API_URL'),
  WHATSAPP_API_TOKEN: optional('WHATSAPP_API_TOKEN'),
}
