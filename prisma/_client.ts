// Cliente Prisma para los scripts de prisma/ (seed, importadores).
// Usa DIRECT_URL (conexión de sesión) — más estable para operaciones batch largas.
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

export function makeClient() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
}
