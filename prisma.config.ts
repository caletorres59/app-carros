import path from 'node:path'
import { defineConfig } from 'prisma/config'

const dbPath = path.join(process.cwd(), 'prisma', 'flotamanager.db')

export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
  datasource: {
    url: `file:${dbPath}`,
  },
  migrate: {
    async adapter() {
      const { PrismaBetterSqlite3 } = await import('@prisma/adapter-better-sqlite3')
      return new PrismaBetterSqlite3({ url: `file:${dbPath}` })
    },
  },
})
