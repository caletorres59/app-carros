import { PrismaClient } from '@prisma/client'
import { PrismaBetterSqlite3 as PrismaAdapter } from '@prisma/adapter-better-sqlite3'
import path from 'node:path'

const dbUrl = `file:${path.join(process.cwd(), 'prisma', 'flotamanager.db')}`

function createPrismaClient() {
  const adapter = new PrismaAdapter({ url: dbUrl })
  return new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0])
}

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createPrismaClient> }

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
