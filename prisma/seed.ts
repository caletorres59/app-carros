import { PrismaClient } from '@prisma/client'
import { PrismaBetterSqlite3 as PrismaAdapter } from '@prisma/adapter-better-sqlite3'
import path from 'node:path'

const dbUrl = `file:${path.join(process.cwd(), 'prisma', 'flotamanager.db')}`
const adapter = new PrismaAdapter({ url: dbUrl })
const db = new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0])

async function main() {
  console.log('Cargando vehículos...')

  const vehicles = [
    { plate: 'BCP-242', alias: 'VINOTINTO', brand: 'Renault',    model: 'Symbol', color: 'Vinotinto', currentKm: 217463 },
    { plate: 'BOV-856', alias: 'AZUL',      brand: 'Renault',    model: 'Symbol', color: 'Azul' },
    { plate: 'BYK-745', alias: 'PROFE',     brand: 'Renault',    model: 'Symbol', color: 'Gris',      currentKm: 133393 },
    { plate: 'CVD-343', alias: 'RAUL',      brand: 'Chevrolet',  model: 'Aveo',   color: 'Gris',      currentKm: 197530 },
    { plate: 'BPN-190', alias: 'POLO',      brand: 'Volkswagen', model: 'Polo',   color: 'Blanco' },
  ]

  for (const v of vehicles) {
    await db.vehicle.upsert({
      where:  { plate: v.plate },
      update: {},
      create: { ...v, status: 'ACTIVE' },
    })
    console.log(`  ✓ ${v.plate} (${v.alias})`)
  }

  console.log('Seed completado.')
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect())
