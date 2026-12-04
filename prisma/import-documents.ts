// Sube las imágenes de HdvCarros/<PLACA (ALIAS)>/<mes>/*.jpeg a Supabase Storage
// y crea un Document por cada una, ligándola (best-effort) a su transacción.
//
//   Entrega* / Comprobante*  → PAYMENT_RECEIPT  → liga al pago más cercano (± 4 días)
//   Factura*                 → VENDOR_INVOICE   → liga al gasto/mant. más cercano (± 6 días)
//   resto                    → DIAGNOSTIC_PHOTO → solo vehículo, sin transacción
//
// Idempotente: Document.storageKey es único; se salta lo ya subido.

import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { DocKind } from '@prisma/client'
import { calendarDate } from '../src/domain/date'
import { makeClient } from './_client'
import { storage, storageKey } from '../src/lib/storage'

const db = makeClient()
const ROOT = path.join(process.cwd(), 'HdvCarros')

const MONTHS: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
  julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10,
  noviembre: 11, diciembre: 12,
}

function classify(filename: string): DocKind {
  const n = filename.toLowerCase()
  if (/^entrega|comprobante/.test(n)) return 'PAYMENT_RECEIPT'
  if (/factura/.test(n)) return 'VENDOR_INVOICE'
  return 'DIAGNOSTIC_PHOTO'
}

/** "Factura tijera derecha 13 de abril 2026.jpeg" → Date, o null. */
function dateFromName(filename: string): Date | null {
  const m = filename.toLowerCase().match(/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+(\d{4})/)
  if (!m) return null
  const day = parseInt(m[1], 10)
  const month = MONTHS[m[2].normalize('NFD').replace(/[̀-ͯ]/g, '')]
  const year = parseInt(m[3], 10)
  if (!month) return null
  return calendarDate(year, month, day)
}

/** "MARZO 2026" | "abril" → {year?, month?} */
function dateFromFolder(folder: string): { year?: number; month?: number } {
  const parts = folder.toLowerCase().split(/\s+/)
  const month = MONTHS[parts[0]?.normalize('NFD').replace(/[̀-ͯ]/g, '') ?? '']
  const year = parts.map(Number).find((n) => n > 2000)
  return { year, month }
}

async function walk(dir: string): Promise<string[]> {
  const out: string[] = []
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await walk(p)))
    else if (/\.(jpe?g|png|pdf)$/i.test(entry.name)) out.push(p)
  }
  return out
}

async function main() {
  console.log('▶ Import Documentos — HdvCarros/**\n')

  try {
    await fs.access(ROOT)
  } catch {
    console.log(`⚠ No existe ${ROOT}. Nada que importar.`)
    process.exit(0)
  }

  const store = await storage()
  const owner = await db.user.findFirst({ where: { role: 'OWNER' } })
  const vehicles = await db.vehicle.findMany()
  const byPlate = new Map(vehicles.map((v) => [v.plate, v]))

  // Solo las carpetas por vehículo (nombre empieza con placa)
  const entries = await fs.readdir(ROOT, { withFileTypes: true })
  const vehicleDirs = entries.filter(
    (e) => e.isDirectory() && /^[A-Z]{3}-\d{3}/.test(e.name)
  )

  let uploaded = 0
  let linked = 0
  let already = 0
  const byKind: Record<string, number> = {}

  for (const dir of vehicleDirs) {
    const plate = dir.name.slice(0, 7) // "BCP-242"
    const vehicle = byPlate.get(plate)
    if (!vehicle) {
      console.log(`  ⚠ carpeta ${dir.name}: placa ${plate} no está en la BD`)
      continue
    }

    const files = await walk(path.join(ROOT, dir.name))
    for (const filePath of files) {
      const filename = path.basename(filePath)
      const folder = path.basename(path.dirname(filePath))
      const kind = classify(filename)
      const key = storageKey('vehiculos', plate, folder, filename)

      const existingDoc = await db.document.findUnique({ where: { storageKey: key } })
      if (existingDoc) {
        already++
        continue
      }

      // fecha: del nombre, si no del folder
      let captured = dateFromName(filename)
      if (!captured) {
        const { year, month } = dateFromFolder(folder)
        if (year && month) captured = calendarDate(year, month, 15)
      }

      const buf = await fs.readFile(filePath)
      const mime = /\.png$/i.test(filename)
        ? 'image/png'
        : /\.pdf$/i.test(filename)
          ? 'application/pdf'
          : 'image/jpeg'
      await store.putObject(key, buf, mime)

      const doc = await db.document.create({
        data: {
          kind,
          title: filename.replace(/\.[^.]+$/, ''),
          storageKey: key,
          mimeType: mime,
          sizeBytes: buf.length,
          capturedAt: captured,
          vehicleId: vehicle.id,
          uploadedById: owner?.id ?? null,
        },
      })
      uploaded++
      byKind[kind] = (byKind[kind] ?? 0) + 1

      // Ligado best-effort
      if (captured && (kind === 'PAYMENT_RECEIPT' || kind === 'VENDOR_INVOICE')) {
        const kinds =
          kind === 'PAYMENT_RECEIPT'
            ? (['PAYMENT'] as const)
            : (['EXPENSE', 'MAINTENANCE'] as const)
        const windowDays = kind === 'PAYMENT_RECEIPT' ? 4 : 6
        const from = new Date(captured)
        from.setUTCDate(from.getUTCDate() - windowDays)
        const to = new Date(captured)
        to.setUTCDate(to.getUTCDate() + windowDays)

        const candidates = await db.transaction.findMany({
          where: {
            vehicleId: vehicle.id,
            kind: { in: [...kinds] },
            date: { gte: from, lte: to },
            deletedAt: null,
          },
        })
        if (candidates.length > 0) {
          candidates.sort(
            (a, b) =>
              Math.abs(a.date.getTime() - captured!.getTime()) -
              Math.abs(b.date.getTime() - captured!.getTime())
          )
          await db.documentLink.create({
            data: { documentId: doc.id, transactionId: candidates[0].id },
          })
          linked++
        }
      }
    }
  }

  console.log(`  Archivos subidos      : ${uploaded}`)
  console.log(`  Ya existían           : ${already}`)
  console.log(`  Ligados a transacción : ${linked}`)
  console.log('  Por tipo:')
  for (const [k, n] of Object.entries(byKind)) console.log(`     ${k.padEnd(18)} ${n}`)

  const totalDocs = await db.document.count()
  console.log(`\n✅ ${totalDocs} documentos en la BD.`)
}

main()
  .catch((e) => {
    console.error('❌ Import de documentos falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
