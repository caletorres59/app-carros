import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { StorageDriver } from './index'

// Driver de desarrollo: guarda en ./storage. Servido por /api/storage/[...key].
// NO usar en producción (Vercel es efímero).

const ROOT = path.join(process.cwd(), 'storage')

function full(key: string) {
  return path.join(ROOT, key)
}

export class LocalStorage implements StorageDriver {
  async putObject(key: string, body: Buffer | Uint8Array) {
    const p = full(key)
    await fs.mkdir(path.dirname(p), { recursive: true })
    await fs.writeFile(p, body)
  }

  async getSignedUrl(key: string) {
    // Sin firma real: la ruta local sirve el archivo directamente.
    return `/api/storage/${key}`
  }

  async deleteObject(key: string) {
    await fs.rm(full(key), { force: true })
  }

  async exists(key: string) {
    try {
      await fs.access(full(key))
      return true
    } catch {
      return false
    }
  }
}
