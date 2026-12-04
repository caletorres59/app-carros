// Carga curada de las cuotas ago-2026 de los 3 carros de Bogotá (BCP-242, BOV-856,
// BYK-745) desde los chats "Flac" (1:1, ~/Downloads/Flac/chat.txt) y "Carros bogota"
// (~/Downloads/Carros bogota/chat.txt).
//
// Contexto: Flac reporta las cuotas semanales por WhatsApp casi siempre citando el
// carro por apodo, no por placa: "carro nuestro"/"socia" = BCP-242 (sociedad 50/50),
// "muchacho"/"pelado"/"el del Chino" = BOV-856 (confirmado en el chat: "Compi el azul
// del pelado", 28-ago), "profe" = BYK-745. Esta correspondencia se verificó cruzando
// las tres etiquetas contra menciones explícitas de "azul"/placa en ambos chats.
//
// LIMITACIÓN IMPORTANTE: el export de WhatsApp se hizo SIN multimedia. La enorme
// mayoría de los reportes semanales de cuota de BOV-856 y BYK-745 entre abr y ago-2026
// solo existen como <imagen omitida> (capturas de transferencia) — el monto no está en
// el texto y no se puede reconstruir sin inventar cifras. Este script solo carga los
// puntos donde Flac escribió el monto en texto plano. El hueco sigue abierto — ver
// notas al final del run.
//
//   npm run import:whatsapp:flac -- --dry-run   → informe, no escribe
//   npm run import:whatsapp:flac                → escribe
//   npm run import:whatsapp:flac -- --force     → borra lo previo de este import y rehace
//
// Idempotente por source='import:whatsapp' + tag en notes.

import type { TxDirection } from '@prisma/client'
import { calendarDate, isoWeekStart } from '../src/domain/date'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')
const FORCE = process.argv.includes('--force')
const SOURCE = 'import:whatsapp'
const TAG = '[WhatsApp Flac ago-2026]'
const money = (n: number) => `$${n.toLocaleString('es-CO')}`

type PaymentSeed = { date: string; plate: 'BCP-242' | 'BOV-856' | 'BYK-745'; amount: number; note: string }

const PAYMENTS: PaymentSeed[] = [
  {
    date: '2026-08-04',
    plate: 'BOV-856',
    amount: 270_000,
    note: 'Chat "Flac" 4-ago: "Mi socio 270 del carro azul" (explícito, sin descuentos).',
  },
  {
    date: '2026-08-04',
    plate: 'BCP-242',
    amount: 200_000,
    note: 'Chat "Flac" 4-ago: "200 del de nosotros" (cuota 240 − 40 de descuento: 18 medio turno + 24 [48 tapones/taxi ÷2]).',
  },
  {
    date: '2026-08-12',
    plate: 'BOV-856',
    amount: 270_000,
    note: 'Chat "Flac" 12-ago: "270 carro pelado". "Pelado" = conductor de BOV-856 (confirmado 28-ago: "Compi el azul del pelado").',
  },
  {
    date: '2026-08-12',
    plate: 'BCP-242',
    amount: 228_000,
    note: 'Chat "Flac" 12-ago: "228 carro nuestro" (ya neto, sin desglose adicional en el chat).',
  },
  {
    date: '2026-08-20',
    plate: 'BYK-745',
    amount: 270_000,
    note: 'Chat "Flac" 20-ago: "Cuota carro profe 270" (mensaje con las 3 cuotas de Bogotá juntas).',
  },
  {
    date: '2026-08-20',
    plate: 'BOV-856',
    amount: 270_000,
    note: 'Chat "Flac" 20-ago: "Cuota muchacho 270" — mismo mensaje, "muchacho" = BOV-856 (distinto de "profe", que se nombra aparte).',
  },
  {
    date: '2026-08-20',
    plate: 'BCP-242',
    amount: 200_000,
    note: 'Chat "Flac" 20-ago: "Carro nuestro 200" — mismo mensaje.',
  },
]

function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return calendarDate(y, m, d)
}

async function main() {
  console.log(`▶ Import WhatsApp — cuotas Bogotá ago-2026 (Flac) ${DRY ? '(DRY RUN)' : ''}\n`)

  const owner = await db.user.findFirst({ where: { role: 'OWNER' } })
  if (!owner) throw new Error('No hay usuario OWNER.')

  const vehicles = await db.vehicle.findMany({
    where: { plate: { in: ['BCP-242', 'BOV-856', 'BYK-745'] } },
    include: { assignments: { where: { isCurrent: true }, take: 1 } },
  })
  const byPlate = new Map(vehicles.map((v) => [v.plate, v]))

  const existing = await db.transaction.count({ where: { notes: { contains: TAG } } })
  if (existing > 0) {
    if (!FORCE) {
      console.log(`⚠ Ya hay ${existing} transacciones con el tag '${TAG}'. Usa --force para rehacer.`)
      process.exit(0)
    }
    if (!DRY) {
      console.log(`  --force: borrando ${existing} previas…`)
      const txs = await db.transaction.findMany({ where: { notes: { contains: TAG } }, select: { id: true } })
      const ids = txs.map((t) => t.id)
      await db.documentLink.deleteMany({ where: { transactionId: { in: ids } } })
      await db.maintenance.deleteMany({ where: { transactionId: { in: ids } } })
      await db.transaction.deleteMany({ where: { id: { in: ids } } })
    }
  }

  let total = 0
  for (const p of PAYMENTS) {
    const vehicle = byPlate.get(p.plate)
    if (!vehicle) throw new Error(`No existe ${p.plate}`)
    const assignment = vehicle.assignments[0] ?? null
    console.log(`   ${p.date}  ${p.plate.padEnd(8)} ${money(p.amount).padStart(10)}  ${p.note}`)
    total += p.amount
    if (DRY) continue

    const date = isoToDate(p.date)
    const weekStart = isoWeekStart(date)
    let weeklyChargeId: string | null = null
    if (assignment) {
      const wc = await db.weeklyCharge.upsert({
        where: { assignmentId_weekStart: { assignmentId: assignment.id, weekStart } },
        update: {},
        create: {
          assignmentId: assignment.id,
          vehicleId: vehicle.id,
          driverId: assignment.driverId,
          weekStart,
          baseAmount: assignment.weeklyRate,
          adjustmentsTotal: 0,
          amountDue: assignment.weeklyRate,
        },
      })
      weeklyChargeId = wc.id
    }
    await db.transaction.create({
      data: {
        vehicleId: vehicle.id,
        driverId: assignment?.driverId ?? null,
        assignmentId: assignment?.id ?? null,
        weeklyChargeId,
        date,
        kind: 'PAYMENT',
        direction: 'IN' as TxDirection,
        amount: p.amount,
        pendingAmount: 0,
        notes: `${TAG} ${p.note}`,
        source: SOURCE,
        createdById: owner.id,
      },
    })
    if (weeklyChargeId) {
      const paid = (await db.transaction.aggregate({ where: { weeklyChargeId }, _sum: { amount: true } }))._sum.amount ?? 0
      const wc = await db.weeklyCharge.findUniqueOrThrow({ where: { id: weeklyChargeId } })
      await db.weeklyCharge.update({
        where: { id: weeklyChargeId },
        data: { amountPaid: paid, status: paid <= 0 ? 'PENDING' : paid >= wc.amountDue ? 'PAID' : 'PARTIAL' },
      })
    }
  }

  console.log(`\n  ─────────────────────────────`)
  console.log(`  Pagos: ${PAYMENTS.length}  Total: ${money(total)}`)
  if (DRY) {
    console.log('\n  (dry run) No se escribió nada.')
  } else {
    console.log('\n✅ Escrito.')
  }

  console.log(`
  ⚠ HUECO SIN CERRAR (no se pudo completar de forma responsable):
  Entre abr-2026 y ago-2026, BOV-856 y BYK-745 tienen ~17 y ~19 semanas de cuota
  respectivamente reportadas por Flac SOLO como <imagen omitida> (captura de
  transferencia) en los chats "Flac" y "Carros bogota". El export de WhatsApp se
  hizo sin adjuntar multimedia, así que esos montos no están en ningún archivo de
  texto disponible — no se pueden reconstruir sin inventar cifras.
  Para cerrar el hueco hace falta una de estas dos cosas:
    1. Volver a exportar esos chats CON multimedia (WhatsApp → chat → Exportar
       chat → Adjuntar archivos), o
    2. Sacar los montos del historial de Nequi/banco para esas fechas.
`)
}

main()
  .catch((e) => {
    console.error('❌ Import falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
