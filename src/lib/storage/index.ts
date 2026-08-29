// Abstracción de almacenamiento de archivos. Driver intercambiable por STORAGE_DRIVER.
//   supabase → Supabase Storage (bucket privado)
//   local    → ./storage en disco (solo desarrollo), servido por /api/storage/[...key]

export interface StorageDriver {
  putObject(key: string, body: Buffer | Uint8Array, contentType: string): Promise<void>
  getSignedUrl(key: string, expiresInSeconds?: number): Promise<string>
  deleteObject(key: string): Promise<void>
  exists(key: string): Promise<boolean>
}

let cached: StorageDriver | null = null

export async function storage(): Promise<StorageDriver> {
  if (cached) return cached
  const driver = process.env.STORAGE_DRIVER || 'supabase'
  if (driver === 'local') {
    const { LocalStorage } = await import('./local')
    cached = new LocalStorage()
  } else {
    const { SupabaseStorage } = await import('./supabase')
    cached = new SupabaseStorage()
  }
  return cached
}

const COMBINING_MARKS = /[̀-ͯ]/g

/** Normaliza segmentos a una key segura para storage: sin tildes ni caracteres raros. */
export function storageKey(...parts: string[]): string {
  return parts
    .map((p) =>
      p
        .normalize('NFD')
        .replace(COMBINING_MARKS, '')
        .replace(/[^a-zA-Z0-9._/-]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
    )
    .join('/')
}
