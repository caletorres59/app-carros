// Carga curada del historial del Aveo (CVD-343 / RAUL) desde el chat de WhatsApp
// "Carros cale" (~/Downloads/Carros cale/chat.txt), periodo may–ago 2026.
//
// La BD ya tiene el Aveo hasta el 28-abr-2026 (import:excel). Este script llena
// el hueco may–ago con los eventos que se pudieron extraer del TEXTO del chat.
// Los montos de las cuotas van en capturas de transferencia que NO están en el
// export; lo que no es explícito va marcado PROVISIONAL / MONTO PENDIENTE en la nota.
//
//   npm run import:whatsapp:cvd343 -- --dry-run   → informe, no escribe
//   npm run import:whatsapp:cvd343                → escribe
//   npm run import:whatsapp:cvd343 -- --force     → borra lo previo de este import y rehace
//
// Idempotente por source='import:whatsapp'.

import type { TxKind, TxDirection, WorkedStatus } from '@prisma/client'
import { calendarDate, isoWeekStart } from '../src/domain/date'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')
const FORCE = process.argv.includes('--force')
const SOURCE = 'import:whatsapp'
const PLATE = 'CVD-343'
const WEEKLY_QUOTA = 270_000

type PaymentSeed = { date: string; amount: number; conf: 'A' | 'M' | 'P'; note: string }
type SpendSeed = {
  date: string
  kind: Extract<TxKind, 'EXPENSE' | 'MAINTENANCE'>
  amount: number
  category: string | null
  conf: 'A' | 'M' | '-'
  note: string
}
type WorkedSeed = { date: string; status: WorkedStatus; note: string }

// ─────────────────────────── Pagos (cuota semanal) ───────────────────────────
const PAYMENTS: PaymentSeed[] = [
  { date: '2026-05-05', amount: 135_000, conf: 'P', note: 'Semana 28abr–4may: solo lun/mié/jue (vie–dom en taller, mar pico y placa). Estimado 270−3×45. MONTO PROVISIONAL — confirmar.' },
  { date: '2026-05-12', amount: 270_000, conf: 'P', note: 'Imagen sin texto (12may 12:04), probable pago semanal completo. MONTO PROVISIONAL — confirmar.' },
  { date: '2026-05-19', amount: 225_000, conf: 'A', note: 'Cuota menos 25 gasolina y 20 "medio del taller".' },
  { date: '2026-05-26', amount: 205_000, conf: 'A', note: 'Cuota menos 45 (lun 25 festivo, viaje a Medellín) y 20 ayuda gasolina. Total 205 confirmado en el chat.' },
  { date: '2026-06-02', amount: 235_000, conf: 'A', note: 'Cuota menos 35 (llanta trasera).' },
  { date: '2026-06-09', amount: 270_000, conf: 'M', note: '"Envío dinero de la semana", sin descuentos → cuota completa (inferido).' },
  { date: '2026-06-16', amount: 270_000, conf: 'M', note: '"Pago de la semana" → cuota completa (inferido).' },
  { date: '2026-06-23', amount: 270_000, conf: 'M', note: '"Dinero de la semana" → cuota completa (inferido). Los +150 "para cale" son préstamo personal, no se importan.' },
  { date: '2026-07-07', amount: 405_000, conf: 'P', note: '"Dos semanas menos 3 días" (23jun–6jul). Estimado 540−3×45. MONTO PROVISIONAL — confirmar.' },
  { date: '2026-07-14', amount: 225_000, conf: 'A', note: 'Cuota menos domingo 13jul (no se trabajó, carro fallando).' },
  { date: '2026-07-21', amount: 270_000, conf: 'M', note: '"Dinero de la semana" → cuota completa (inferido).' },
  { date: '2026-07-28', amount: 270_000, conf: 'M', note: '"Dinero de la semana" → cuota completa (inferido).' },
  { date: '2026-08-04', amount: 235_000, conf: 'A', note: '"Dinero de la semana menos 35 mil" (concepto del descuento no especificado en el chat).' },
]

// ─────────────────────────── Gastos y mantenimientos ───────────────────────────
const SPEND: SpendSeed[] = [
  { date: '2026-05-19', kind: 'EXPENSE', amount: 25_000, category: 'Gasolina', conf: 'A', note: 'Gasolina (descontada del pago del 19may).' },
  { date: '2026-05-19', kind: 'EXPENSE', amount: 20_000, category: null, conf: 'M', note: '"Medio del taller" (descontado del pago del 19may) — concepto poco claro.' },
  { date: '2026-05-26', kind: 'EXPENSE', amount: 20_000, category: 'Gasolina', conf: 'A', note: 'Ayuda gasolina (descontada del pago del 26may).' },
  { date: '2026-06-02', kind: 'MAINTENANCE', amount: 35_000, category: 'Llantas', conf: 'A', note: 'Llanta trasera (descontada del pago del 2jun).' },
  { date: '2026-06-04', kind: 'MAINTENANCE', amount: 0, category: 'Cambio de aceite', conf: '-', note: 'Cambio de aceite (entró a taller 3jun por fuga de aceite). MONTO PENDIENTE — la factura no está en el chat.' },
  { date: '2026-07-13', kind: 'MAINTENANCE', amount: 85_000, category: 'Eléctrico', conf: 'A', note: 'Cables/bujías $45 + mano de obra $40 (perdía fuerza, se ahogaba). Pago a Bancolombia ahorros 31195353851.' },
  { date: '2026-07-31', kind: 'MAINTENANCE', amount: 0, category: 'Alineación', conf: '-', note: 'Alineación (31jul). "Ya me llegó la factura" — MONTO PENDIENTE, no está en el chat.' },
  { date: '2026-08-04', kind: 'EXPENSE', amount: 35_000, category: null, conf: 'M', note: 'Descuento de $35.000 del pago del 4ago — concepto no especificado en el chat.' },
  { date: '2026-08-08', kind: 'MAINTENANCE', amount: 200_000, category: 'Motor', conf: 'A', note: 'Bomba (de gasolina) $120 + mano de obra $80. Se ahogaba / perdía fuerza. Mecánico "Campanita".' },
  { date: '2026-08-24', kind: 'MAINTENANCE', amount: 0, category: 'Cambio de aceite', conf: '-', note: 'Cambio de aceite (24ago). MONTO PENDIENTE — sin monto en el chat.' },
]

// ─────────────────────────── Días no trabajados ───────────────────────────
const WORKED: WorkedSeed[] = [
  { date: '2026-05-01', status: 'WORKSHOP', note: 'Carro entró a taller (revisión muñeco / consumo).' },
  { date: '2026-05-02', status: 'WORKSHOP', note: 'En taller.' },
  { date: '2026-05-03', status: 'WORKSHOP', note: 'En taller.' },
  { date: '2026-05-25', status: 'HOLIDAY', note: 'Lunes festivo, viaje a Medellín — no se trabajó.' },
  { date: '2026-07-13', status: 'NOT_WORKED', note: 'Domingo, no se salió a trabajar (carro fallando, llevado al taller).' },
]

const TAG = '[WhatsApp]'
function tagged(note: string): string {
  return `${TAG} ${note}`
}

function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return calendarDate(y, m, d)
}

async function main() {
  console.log(`▶ Import WhatsApp — Aveo ${PLATE} ${DRY ? '(DRY RUN)' : ''}\n`)

  const vehicle = await db.vehicle.findUnique({
    where: { plate: PLATE },
    include: { assignments: { where: { isCurrent: true }, take: 1 } },
  })
  if (!vehicle) throw new Error(`No existe el vehículo ${PLATE}. Corre \`npm run seed\` primero.`)
  const assignment = vehicle.assignments[0] ?? null
  if (!assignment) throw new Error(`${PLATE} no tiene asignación vigente.`)

  const owner = await db.user.findFirst({ where: { role: 'OWNER' } })
  if (!owner) throw new Error('No hay usuario OWNER. Corre `npm run seed` primero.')

  // ── Idempotencia ────────────────────────────────────────────────
  const existing = await db.transaction.count({ where: { vehicleId: vehicle.id, source: SOURCE } })
  if (existing > 0) {
    if (!FORCE) {
      console.log(`⚠ Ya hay ${existing} transacciones source='${SOURCE}' para ${PLATE}. Usa --force para rehacer.`)
      await db.$disconnect()
      process.exit(0)
    }
    if (!DRY) {
      console.log(`  --force: borrando ${existing} transacciones previas del import…`)
      const txs = await db.transaction.findMany({ where: { vehicleId: vehicle.id, source: SOURCE }, select: { id: true } })
      const ids = txs.map((t) => t.id)
      await db.documentLink.deleteMany({ where: { transactionId: { in: ids } } })
      await db.maintenance.deleteMany({ where: { transactionId: { in: ids } } })
      await db.transaction.deleteMany({ where: { id: { in: ids } } })
      await db.weeklyCharge.deleteMany({ where: { vehicleId: vehicle.id, payments: { none: {} }, amountPaid: 0 } })
      await db.workedDay.deleteMany({ where: { vehicleId: vehicle.id, notes: { startsWith: TAG } } })
    }
  }

  let payCount = 0
  let spendCount = 0
  let workedCount = 0
  let paySum = 0
  let spendSum = 0
  const touchedCharges = new Set<string>()

  // ── Pagos ───────────────────────────────────────────────────────
  console.log('  Pagos (cuota semanal):')
  for (const p of PAYMENTS) {
    const date = isoToDate(p.date)
    const weekStart = isoWeekStart(date)
    console.log(`     ${p.date}  $${p.amount.toLocaleString('es-CO').padStart(9)}  [${p.conf}]  ${p.note}`)
    paySum += p.amount
    payCount++
    if (DRY) continue

    const wc = await db.weeklyCharge.upsert({
      where: { assignmentId_weekStart: { assignmentId: assignment.id, weekStart } },
      update: {},
      create: {
        assignmentId: assignment.id,
        vehicleId: vehicle.id,
        driverId: assignment.driverId,
        weekStart,
        baseAmount: WEEKLY_QUOTA,
        adjustmentsTotal: 0,
        amountDue: WEEKLY_QUOTA,
      },
    })
    touchedCharges.add(wc.id)

    await db.transaction.create({
      data: {
        vehicleId: vehicle.id,
        driverId: assignment.driverId,
        assignmentId: assignment.id,
        weeklyChargeId: wc.id,
        date,
        kind: 'PAYMENT',
        direction: 'IN' as TxDirection,
        amount: p.amount,
        pendingAmount: 0,
        notes: tagged(p.note),
        source: SOURCE,
        createdById: owner.id,
      },
    })
  }

  // ── Gastos / mantenimientos ─────────────────────────────────────
  console.log('\n  Gastos y mantenimientos:')
  for (const s of SPEND) {
    const date = isoToDate(s.date)
    console.log(`     ${s.date}  ${s.kind.padEnd(11)} $${s.amount.toLocaleString('es-CO').padStart(9)}  [${s.conf}]  ${s.category ?? '—'} · ${s.note}`)
    spendSum += s.amount
    spendCount++
    if (DRY) continue

    const tx = await db.transaction.create({
      data: {
        vehicleId: vehicle.id,
        date,
        kind: s.kind,
        direction: 'OUT' as TxDirection,
        amount: s.amount,
        pendingAmount: 0,
        category: s.category,
        notes: tagged(s.note),
        source: SOURCE,
        createdById: owner.id,
      },
    })

    if (s.kind === 'MAINTENANCE') {
      await db.maintenance.create({
        data: {
          vehicleId: vehicle.id,
          transactionId: tx.id,
          date,
          category: s.category ?? 'Otro',
          description: s.note,
          cost: s.amount,
          createdById: owner.id,
        },
      })
    }
  }

  // ── Días no trabajados ──────────────────────────────────────────
  console.log('\n  Días no trabajados:')
  for (const w of WORKED) {
    const date = isoToDate(w.date)
    console.log(`     ${w.date}  ${w.status.padEnd(10)}  ${w.note}`)
    workedCount++
    if (DRY) continue
    await db.workedDay.upsert({
      where: { vehicleId_date: { vehicleId: vehicle.id, date } },
      update: { status: w.status, notes: tagged(w.note) },
      create: { vehicleId: vehicle.id, date, status: w.status, notes: tagged(w.note), createdById: owner.id },
    })
  }

  // ── Recalcular cuotas semanales tocadas ─────────────────────────
  if (!DRY && touchedCharges.size > 0) {
    const charges = await db.weeklyCharge.findMany({ where: { id: { in: [...touchedCharges] } }, include: { payments: true } })
    for (const wc of charges) {
      const paid = wc.payments.reduce((acc, p) => acc + p.amount, 0)
      const status = paid <= 0 ? 'PENDING' : paid >= wc.amountDue ? 'PAID' : 'PARTIAL'
      await db.weeklyCharge.update({ where: { id: wc.id }, data: { amountPaid: paid, status } })
    }
  }

  // ── Resumen ─────────────────────────────────────────────────────
  console.log('\n  ─────────────────────────────')
  console.log(`  Pagos                 : ${payCount}   ($${paySum.toLocaleString('es-CO')})`)
  console.log(`  Gastos/mantenimientos : ${spendCount}   ($${spendSum.toLocaleString('es-CO')})`)
  console.log(`  Días no trabajados    : ${workedCount}`)
  console.log(`  Efecto en SUM(amount) : +$${(paySum + spendSum).toLocaleString('es-CO')}`)

  if (DRY) {
    console.log('\n  (dry run) No se escribió nada.')
  } else {
    const agg = await db.transaction.aggregate({
      where: { vehicleId: vehicle.id, source: SOURCE },
      _sum: { amount: true },
      _count: true,
    })
    console.log(`\n✅ Escrito. ${agg._count} transacciones source='${SOURCE}' para ${PLATE}, suman $${agg._sum.amount?.toLocaleString('es-CO')}.`)
  }
}

main()
  .catch((e) => {
    console.error('❌ Import falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
