// Carga curada de los gastos de taller del Renault Symbol (BCP-242) desde el chat
// "Ivan Torres" (~/Downloads/Ivan Torres/chat.txt), abr–ago 2026.
//
// Ivan Torres ("primo") es el mecánico del Symbol. El chat trae la reparación de
// motor de junio (empaque de culata + 4 válvulas de escape torcidas + kit correa
// repartición + bomba de agua) y trabajos posteriores.
//
// BCP-242 = sociedad 50/50 con Flac/Lucas → TODO gasto entra al libro DIVIDIDO
// POR 2 (solo la parte de Cale), con nota "½ sociedad". Los montos de abajo YA
// están a la mitad.
//
// Muchos montos van en <mensaje de voz omitido> y en PDF ("Cuenta … .pdf") que no
// están en el export → van marcados MONTO PENDIENTE (amount 0) para que Cale los
// complete contra los comprobantes. conf: A=texto explícito · M=aproximado · P=pendiente.
//
//   npm run import:whatsapp:ivantorres -- --dry-run   → informe, no escribe
//   npm run import:whatsapp:ivantorres                → escribe
//   npm run import:whatsapp:ivantorres -- --force     → borra lo previo de este import y rehace
//
// Idempotente por la etiqueta en `notes`.

import type { TxDirection, TxKind } from '@prisma/client'
import { parseCalendarDate } from '../src/domain/date'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')
const FORCE = process.argv.includes('--force')
const SOURCE = 'import:whatsapp'
const PLATE = 'BCP-242'
const TAG = '[WhatsApp Ivan Torres]'
const HALF = '½ sociedad'
const money = (n: number) => `$${n.toLocaleString('es-CO')}`

type SpendSeed = {
  date: string
  amount: number // YA a la mitad de Cale (0 = MONTO PENDIENTE)
  bruto: number | null // valor total antes de dividir (informativo)
  category: string
  conf: 'A' | 'M' | 'P'
  note: string
}

const SPEND: SpendSeed[] = [
  {
    date: '2026-04-23',
    bruto: 260_000,
    amount: 130_000,
    category: 'Motor',
    conf: 'M',
    note: 'Bujías, filtros y limpiador de cuerpo de aceleración. Ivan: "Aprox 260000". $260.000 ÷2.',
  },
  {
    date: '2026-06-19',
    bruto: null,
    amount: 0,
    category: 'Motor',
    conf: 'P',
    note: 'Abono para arrancar la reparación de motor de junio (empaque culata + 4 válvulas de escape + kit correa repartición + bomba de agua). Monto en imagen de transferencia (no está en el export). MONTO PENDIENTE — confirmar; luego ÷2.',
  },
  {
    date: '2026-07-01',
    bruto: 360_000,
    amount: 180_000,
    category: 'Motor',
    conf: 'A',
    note: 'Reparación de motor de junio (culata/válvulas). Cale: "Le debería 360" + comprobante. PDF "Cuenta Renault symbol Julio 1 26". $360.000 ÷2. (Cotización inicial 18-jun: $1.520.000, reducida comprando solo las 4 válvulas torcidas.)',
  },
  {
    date: '2026-08-24',
    bruto: null,
    amount: 0,
    category: 'Motor',
    conf: 'P',
    note: 'Symbol entra al taller por recalentamiento; queda internado. PDF "Cuenta Renault symbol Agosto 24 26". Monto en PDF/audio (no está en el export). MONTO PENDIENTE — confirmar; luego ÷2.',
  },
  {
    date: '2026-08-26',
    bruto: 400_000,
    amount: 200_000,
    category: 'Motor',
    conf: 'M',
    note: 'Pago al taller: "400 con el cambio" (380 + 20) + comprobantes. $400.000 ÷2. ⚠ VERIFICAR que sea el Symbol/BCP-242 y no otro carro (el chat menciona a Raúl y "el vecino" en la logística de entrega).',
  },
]

async function main() {
  console.log(`▶ Import WhatsApp — Ivan Torres (taller Symbol ${PLATE}) ${DRY ? '(DRY RUN)' : ''}\n`)

  const vehicle = await db.vehicle.findUnique({ where: { plate: PLATE } })
  if (!vehicle) throw new Error(`No existe ${PLATE}. Corre \`npm run seed\`.`)
  const owner = await db.user.findFirst({ where: { role: 'OWNER' } })
  if (!owner) throw new Error('No hay usuario OWNER.')

  const existing = await db.transaction.findMany({
    where: { vehicleId: vehicle.id, source: SOURCE, notes: { contains: TAG } },
    select: { id: true },
  })
  if (existing.length > 0) {
    if (!FORCE) {
      console.log(`  ⚠ ya hay ${existing.length} transacciones de este import para ${PLATE}. Usa --force para rehacer.`)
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

  // Dedupe defensivo contra cualquier otro import: misma fecha + categoría Motor.
  const others = await db.transaction.findMany({
    where: {
      vehicleId: vehicle.id,
      kind: { in: ['EXPENSE', 'MAINTENANCE'] },
      category: 'Motor',
      NOT: { notes: { contains: TAG } },
    },
    select: { date: true, amount: true, notes: true },
  })
  const otherKeys = new Set(others.map((t) => t.date.toISOString().slice(0, 10)))

  let sum = 0
  let pendientes = 0
  for (const s of SPEND) {
    if (otherKeys.has(s.date)) {
      console.log(`  ${s.date}  ⚠ ya existe un gasto Motor en esa fecha (otro import) — se salta`)
      continue
    }
    const brutoStr = s.bruto ? ` (bruto ${money(s.bruto)})` : ''
    const amountStr = s.amount === 0 ? 'PENDIENTE' : money(s.amount)
    console.log(`  ${s.date}  ${amountStr.padStart(12)}${brutoStr}  [${s.conf}]  ${s.note.slice(0, 70)}`)
    sum += s.amount
    if (s.amount === 0) pendientes++
    if (DRY) continue

    const date = parseCalendarDate(s.date)
    const tx = await db.transaction.create({
      data: {
        vehicleId: vehicle.id,
        date,
        kind: 'MAINTENANCE' as TxKind,
        direction: 'OUT' as TxDirection,
        amount: s.amount,
        pendingAmount: 0,
        category: s.category,
        notes: `${TAG} ${s.note}${s.amount > 0 ? ` · ${HALF}` : ''}`,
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
  console.log(`  Gastos de taller       : ${SPEND.length}`)
  console.log(`  Con monto              : ${money(sum)}  (ya ÷2)`)
  console.log(`  MONTO PENDIENTE        : ${pendientes}  (Cale completa contra los PDF)`)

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
