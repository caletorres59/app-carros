import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { StorageDriver } from './index'

// Cliente de servicio (secret key): acceso completo, solo en el servidor.
function client(): SupabaseClient {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Falta SUPABASE_URL o SUPABASE_SECRET_KEY')
  return createClient(url, key, { auth: { persistSession: false } })
}

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'flota'

export class SupabaseStorage implements StorageDriver {
  private sb = client()

  async putObject(key: string, body: Buffer | Uint8Array, contentType: string) {
    const { error } = await this.sb.storage
      .from(BUCKET)
      .upload(key, body, { contentType, upsert: true })
    if (error) throw new Error(`Storage upload falló (${key}): ${error.message}`)
  }

  async getSignedUrl(key: string, expiresInSeconds = 3600) {
    const { data, error } = await this.sb.storage
      .from(BUCKET)
      .createSignedUrl(key, expiresInSeconds)
    if (error || !data) throw new Error(`Storage signed URL falló (${key}): ${error?.message}`)
    return data.signedUrl
  }

  async deleteObject(key: string) {
    const { error } = await this.sb.storage.from(BUCKET).remove([key])
    if (error) throw new Error(`Storage delete falló (${key}): ${error.message}`)
  }

  async exists(key: string) {
    const slash = key.lastIndexOf('/')
    const dir = slash === -1 ? '' : key.slice(0, slash)
    const name = slash === -1 ? key : key.slice(slash + 1)
    const { data } = await this.sb.storage.from(BUCKET).list(dir, { search: name })
    return !!data?.some((f) => f.name === name)
  }
}
