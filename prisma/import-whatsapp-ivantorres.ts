// Carga curada de los gastos de taller desde el chat "Ivan Torres"
// (~/Downloads/Ivan Torres/chat.txt), abr–ago 2026. Ivan Torres ("primo") es el
// mecánico. El chat trabaja dos carros:
//   - el Renault Symbol VINOTINTO (BCP-242) — sociedad 50/50 → gasto ÷2 en el libro
//   - el Renault Symbol AZUL (BOV-856) — propio → gasto completo
// La reparación de motor de junio (empaque culata + 4 válvulas + kit correa +
// bomba de agua) fue del vinotinto; el episodio de recalentamiento de ago-2026
// fue del azul (confirmado por Cale).
//
// Montos que van en <audio omitido> o en PDF ("Cuenta … .pdf") quedan como
// MONTO PENDIENTE (amount 0) para completar contra los comprobantes.
// conf: A=texto explícito · M=aproximado · P=pendiente.
//
//   npm run import:whatsapp:ivantorres -- --dry-run   → informe, no escribe
//   npm run import:whatsapp:ivantorres                → escribe
//   npm run import:whatsapp:ivantorres -- --force     → borra lo previo y rehace
//
// Idempotente por la etiqueta en `notes`.

import type { TxDirection, TxKind } from '@prisma/client'
import { parseCalendarDate } from '../src/domain/date'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')
const FORCE = process.argv.includes('--force')
const SOURCE = 'import:whatsapp'
const TAG = '[WhatsApp Ivan Torres]'
const HALF = '½ sociedad'
const money = (n: number) => `$${n.toLocaleString('es-CO')}`

type SpendSeed = {
  date: string
  plate: 'BCP-242' | 'BOV-856'
  sociedad: boolean // true → el monto de abajo ya está ÷2; la nota lleva "½ sociedad"
  amount: number // lo que entra al libro (0 = MONTO PENDIENTE)
  bruto: number | null // valor total antes de dividir (informativo)
  category: string
  conf: 'A' | 'M' | 'P'
  note: string
}

const SPEND: SpendSeed[] = [
  {
    date: '2026-04-23',
    plate: 'BCP-242',
    sociedad: true,
    bruto: 260_000,
    amount: 130_000,
    category: 'Motor',
    conf: 'M',
    note: 'Bujías, filtros y limpiador de cuerpo de aceleración. Ivan: "Aprox 260000". $260.000 ÷2.',
  },
  {
    date: '2026-06-19',
    plate: 'BCP-242',
    sociedad: true,
    bruto: null,
    amount: 0,
    category: 'Motor',
    conf: 'P',
    note: 'Abono para arrancar la reparación de motor de junio (empaque culata + 4 válvulas de escape + kit correa repartición + bomba de agua). Monto en imagen de transferencia (no está en el export). MONTO PENDIENTE — confirmar; luego ÷2.',
  },
  {
    date: '2026-07-01',
    plate: 'BCP-242',
    sociedad: true,
    bruto: 360_000,
    amount: 180_000,
    category: 'Motor',
    conf: 'A',
    note: 'Reparación de motor de junio (culata/válvulas). Cale: "Le debería 360" + comprobante. PDF "Cuenta Renault symbol Julio 1 26". $360.000 ÷2. (Cotización inicial 18-jun: $1.520.000, reducida comprando solo las 4 válvulas torcidas.)',
  },
  {
    date: '2026-08-24',
    plate: 'BOV-856',
    sociedad: false,
    bruto: null,
    amount: 0,
    category: 'Motor',
    conf: 'P',
    note: 'Symbol azul entra al taller por recalentamiento; queda internado. PDF "Cuenta Renault symbol Agosto 24 26". Monto en PDF/audio (no está en el export). MONTO PENDIENTE — confirmar.',
  },
  {
    date: '2026-08-26',
    plate: 'BOV-856',
    sociedad: false,
    bruto: 400_000,
    amount: 400_000,
    category: 'Motor',
    conf: 'M',
    note: 'Pago al taller: "400 con el cambio" (380 + 20) + comprobantes. Symbol azul (confirmado por Cale).',
  },
]

async function main() {
  console.log(`▶ Import WhatsApp — Ivan Torres (taller) ${DRY ? '(DRY RUN)' : ''}\n`)

  const vehicles = await db.vehicle.findMany({ where: { plate: { in: ['BCP-242', 'BOV-856'] } } })
  const byPlate = new Map(vehicles.map((v) => [v.plate, v]))
  if (byPlate.size < 2) throw new Error('Faltan BCP-242 / BOV-856. Corre `npm run seed`.')
  const owner = await db.user.findFirst({ where: { role: 'OWNER' } })
  if (!owner) throw new Error('No hay usuario OWNER.')

  const existing = await db.transaction.findMany({
    where: { source: SOURCE, notes: { contains: TAG } },
    select: { id: true },
  })
  if (existing.length > 0) {
    if (!FORCE) {
      console.log(`  ⚠ ya hay ${existing.length} transacciones de este import. Usa --force para rehacer.`)
      return
    }
    if (!DRY) {
      const ids = existing.map((t) => t.id)
      console.log(`  --force: borrando ${ids.length} previas…`)
      await db.documentLink.deleteMany({ where: { transactionId: { in: ids } } })
      await db.maintenance.deleteMany({ where: { transactionId: { in: ids } } })
      await db.transaction.deleteMany({ where: { id: { in: ids } } })
    }
  }

  // Dedupe defensivo: mismo carro + fecha + categoría Motor en otro import.
  const others = await db.transaction.findMany({
    where: { kind: { in: ['EXPENSE', 'MAINTENANCE'] }, category: 'Motor', NOT: { notes: { contains: TAG } } },
    select: { date: true, vehicleId: true },
  })
  const otherKeys = new Set(others.map((t) => `${t.vehicleId}|${t.date.toISOString().slice(0, 10)}`))

  let sum = 0
  let pendientes = 0
  for (const s of SPEND) {
    const vehicle = byPlate.get(s.plate)!
    if (otherKeys.has(`${vehicle.id}|${s.date}`)) {
      console.log(`  ${s.date} ${s.plate}  ⚠ ya existe un gasto Motor en esa fecha (otro import) — se salta`)
      continue
    }
    const brutoStr = s.bruto && s.bruto !== s.amount ? ` (bruto ${money(s.bruto)})` : ''
    const amountStr = s.amount === 0 ? 'PENDIENTE' : money(s.amount)
    console.log(`  ${s.date} ${s.plate}  ${amountStr.padStart(12)}${brutoStr}  [${s.conf}]  ${s.note.slice(0, 60)}`)
    sum += s.amount
    if (s.amount === 0) pendientes++
    if (DRY) continue

    const date = parseCalendarDate(s.date)
    const notes = `${TAG} ${s.note}${s.sociedad && s.amount > 0 ? ` · ${HALF}` : ''}`
    const tx = await db.transaction.create({
      data: {
        vehicleId: vehicle.id,
        date,
        kind: 'MAINTENANCE' as TxKind,
        direction: 'OUT' as TxDirection,
        amount: s.amount,
        pendingAmount: 0,
        category: s.category,
        notes,
        source: SOURCE,
        createdById: owner.id,
      },
    })
    await db.maintenance.create({
      data: {
        vehicleId: vehicle.id,
        transactionId: tx.id,
        date,
        category: s.category,
        description: s.note,
        cost: s.amount,
        vendorName: 'Ivan Torres (taller)',
        createdById: owner.id,
      },
    })
  }

  console.log('\n  ─────────────────────────────')
  console.log(`  Gastos de taller : ${SPEND.length}`)
  console.log(`  Con monto        : ${money(sum)}`)
  console.log(`  MONTO PENDIENTE  : ${pendientes}  (Cale completa contra los PDF)`)

  if (DRY) {
    console.log('\n  (dry run) No se escribió nada.')
  } else {
    const wa = await db.transaction.aggregate({ where: { source: SOURCE }, _sum: { amount: true } })
    console.log(`\n✅ Escrito. SUM source='${SOURCE}' ahora = ${money(wa._sum.amount ?? 0)}.`)
  }
}

main()
  .catch((e) => {
    console.error('❌ Import falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
