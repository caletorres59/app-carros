// Fechas de SOAT y tecnomecánica de la flota, tomadas del chat "Carros bogota"
// (Flac, 21-abr-2026: "Póngale un recordatorio a todo eso").
//
//   npm run docs:legales -- --dry-run
//   npm run docs:legales
//
// Idempotente: si la fecha ya está, no toca nada.

import { parseCalendarDate } from '../src/domain/date'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')

type DocFecha = { plate: string; soat: string; tecno: string; nota: string }

const DOCS: DocFecha[] = [
  { plate: 'BCP-242', soat: '2026-06-22', tecno: '2027-04-24', nota: 'Flac 21-abr: SOAT "para el 22 de junio"; tecno hecha ~24-abr-2026 → +1 año.' },
  { plate: 'BOV-856', soat: '2026-05-04', tecno: '2026-10-10', nota: 'Flac 21-abr: SOAT "para el 4 de mayo"; tecno "10 de octubre".' },
  { plate: 'BYK-745', soat: '2027-01-12', tecno: '2026-09-05', nota: 'Flac 21-abr: SOAT "12 de enero de 2027"; tecno "5 de septiembre".' },
  { plate: 'CVD-343', soat: '2026-08-14', tecno: '2026-10-03', nota: 'Flac 21-abr: "Tecno 3 de octubre y soat 14 agosto".' },
]

async function main() {
  console.log(`▶ Fechas SOAT / tecnomecánica ${DRY ? '(DRY RUN)' : ''}\n`)

  for (const d of DOCS) {
    const vehicle = await db.vehicle.findUnique({ where: { plate: d.plate } })
    if (!vehicle) {
      console.log(`  ⚠ ${d.plate} no existe — se salta`)
      continue
    }
    for (const [kind, iso] of [
      ['SOAT', d.soat],
      ['TECNO', d.tecno],
    ] as const) {
      const existing = await db.vehicleDocument.findFirst({ where: { vehicleId: vehicle.id, docKind: kind } })
      const current = existing?.expiryDate?.toISOString().slice(0, 10) ?? '—'
      const same = current === iso
      console.log(`  ${d.plate} ${kind.padEnd(5)} ${current} → ${iso}${same ? '  (ya está)' : ''}`)
      if (DRY || same) continue
      const data = { expiryDate: parseCalendarDate(iso) }
      if (existing) await db.vehicleDocument.update({ where: { id: existing.id }, data })
      else await db.vehicleDocument.create({ data: { vehicleId: vehicle.id, docKind: kind, ...data } })
    }
  }

  console.log(DRY ? '\n  (dry run) No se escribió nada.' : '\n✅ Fechas aplicadas.')
}

main()
  .catch((e) => {
    console.error('❌ Falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
