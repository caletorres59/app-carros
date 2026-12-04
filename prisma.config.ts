import path from 'node:path'
import { config as loadEnv } from 'dotenv'
import { defineConfig } from 'prisma/config'

// Next.js usa .env.local; Prisma no lo carga solo.
loadEnv({ path: path.join(process.cwd(), '.env.local') })

// Prisma 7: las URLs no van en schema.prisma.
// Migraciones → DIRECT_URL (pooler de Supabase en modo sesión, puerto 5432).
// Runtime de la app → DATABASE_URL vía el adapter en src/lib/db.ts.
export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
  datasource: {
    url: process.env.DIRECT_URL!,
  },
})
