// Carga curada del "carro rojo" (BCP-242) desde el chat "Carros bogota"
// (~/Downloads/Carros bogota/chat.txt), periodo may–jul 2026.
//
// BCP-242 = sociedad 50/50 con "Flac"/Lucas (Bogotá): cuota $240.000/semana,
// todo gasto se divide por mitad (solo entra la parte de Cale).
//
// El script hace 5 cosas, cada una con su propio guard de idempotencia:
//   1. Parte la asignación ($300k hasta 2026-03-14, nueva $240k desde 2026-03-15)
//   2. Corrige el mantenimiento del 24-abr del Excel a la mitad (tecno, aceite)
//   3. Recomputa las cuotas semanales 2026 de BCP-242 a base $240.000
//   4. Inserta los movimientos del chat (source='import:whatsapp')
//   5. Actualiza SOAT/tecno de BCP-242
//
//   npm run import:whatsapp:bcp242 -- --dry-run   → informe, no escribe
//   npm run import:whatsapp:bcp242                → escribe
//   npm run import:whatsapp:bcp242 -- --force     → rehace solo la parte de WhatsApp (paso 4)

import type { TxKind, TxDirection } from '@prisma/client'
import { calendarDate, isoWeekStart } from '../src/domain/date'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')
const FORCE = process.argv.includes('--force')
const SOURCE = 'import:whatsapp'
const PLATE = 'BCP-242'
const WEEKLY_QUOTA = 240_000
const SPLIT_DATE = '2026-03-15' // desde aquí rige la cuota de $240k (sociedad Bogotá)
const TAG = '[WhatsApp]'

type PaymentSeed = { date: string; amount: number; conf: 'A' | 'M' | 'P'; note: string }
type SpendSeed = {
  date: string
  kind: Extract<TxKind, 'EXPENSE' | 'MAINTENANCE'>
  amount: number
  category: string | null
  conf: 'A' | 'M' | 'P'
  note: string
}

// ── Pagos del rojo (cuota base $240.000, montos NETOS que reporta Flac) ──
const PAYMENTS: PaymentSeed[] = [
  { date: '2026-05-08', amount: 153_000, conf: 'P', note: 'Cuentas de Flac: 240 − 87 (½ día entrega carro del profe 17, saldo previo a favor 8, transportes 22, ½ arreglo testigo aceite 40) = 153.' },
  { date: '2026-05-16', amount: 90_000, conf: 'P', note: 'Cuota carro rojo. El conductor no dio la plata completa; queda saldo de $150.000.' },
  { date: '2026-05-24', amount: 198_000, conf: 'P', note: 'Pago carro rojo. Descuentan 32 (semana del aceite) + 10 (faltante del cambio de aceite del profe). El saldo de $150.000 sigue pendiente.' },
  { date: '2026-05-27', amount: 210_000, conf: 'P', note: '"Cuota carro de 240 más abono de 60, me faltan 90" → ~210 recibido. Atribuido a BCP-242 por la cuota de 240 (el chat no rotula el carro).' },
  { date: '2026-06-04', amount: 210_000, conf: 'M', note: 'Carro rojo: "Debo 30 nada más" → pagó ~210, queda debiendo $30.000.' },
  { date: '2026-06-20', amount: 220_000, conf: 'P', note: '"Última semana" carro rojo: 240 − 20 (medio turno gastado en la entrega del carro al señor). Bloque de cuentas del 20 jun (con grúas y saldos corridos citados aparte).' },
  { date: '2026-07-21', amount: 173_000, conf: 'A', note: '"173 carro nuestro" (mensaje de Cale, 21 jul).' },
]

// ── Gastos / mantenimientos del rojo (ya a la MITAD de Cale) ──
const SPEND: SpendSeed[] = [
  { date: '2026-05-08', kind: 'MAINTENANCE', amount: 40_000, category: 'Motor', conf: 'A', note: 'Arreglo testigo de aceite: pera $45 + domicilio $15 + mano de obra $20 = $80.000 ÷2. (Daniel confirma $45 de la pera.)' },
  { date: '2026-06-13', kind: 'MAINTENANCE', amount: 75_000, category: 'Grúa', conf: 'P', note: 'Primera grúa (el rojo se varó). $150.000 ÷2. Flac lo descontó del saldo sin dividir — reparto a confirmar.' },
  { date: '2026-06-18', kind: 'MAINTENANCE', amount: 80_000, category: 'Grúa', conf: 'P', note: 'Segunda grúa. $160.000 ÷2. Reparto a confirmar.' },
  { date: '2026-06-18', kind: 'EXPENSE', amount: 12_500, category: 'Parqueadero', conf: 'P', note: 'Parqueadero $25.000 ÷2 (bloque de cuentas del 20 jun).' },
]

// El carro es sociedad 50/50 (Cale & Flac) desde siempre → TODO gasto va a la
// mitad de Cale en el libro. El Excel los cargó a valor completo.
const HALF_MARK = '½ sociedad'
// Gastos cuyo valor correcto NO es la simple mitad del registro (llevan un extra).
const EXCEL_SPECIAL: { match: string; after: number; note: string }[] = [
  { match: 'REVISION TECNOMECANICA', after: 185_000, note: 'tecno $170k + gaseosa sincronización $15k = $370k ÷2' },
]
// El admin YA registró estos a la mitad — no volver a dividir.
const YA_MITAD = ['CAMBIO DE LLANTA DE REPUESTO']
// No son costo compartido (lucro cesante, etc.) — no dividir.
const NO_DIVIDIR = ['NO TRABAJAD']

// ── SOAT / tecno de BCP-242 ──
const VEHICLE_DOCS: { kind: 'SOAT' | 'TECNO'; expiry: string; note: string }[] = [
  { kind: 'SOAT', expiry: '2026-06-22', note: 'Flac 21-abr: "está para el 22 de junio".' },
  { kind: 'TECNO', expiry: '2027-04-24', note: 'Tecnomecánica hecha el 24-abr-2026 (chat + Excel) → +1 año.' },
]

// Fechas de los otros carros que dio Flac el 21-abr (solo se informan)
const OTHER_DOCS_INFO = [
  'BOV-856  SOAT 2026-05-04 · TECNO 2026-10-10',
  'BYK-745  SOAT 2027-01-12 · TECNO 2026-09-05',
  'CVD-343  SOAT 2026-08-14 · TECNO 2026-10-03',
]

function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return calendarDate(y, m, d)
}
const money = (n: number) => `$${n.toLocaleString('es-CO')}`

async function main() {
  console.log(`▶ Import WhatsApp — Carro rojo ${PLATE} (sociedad 50/50) ${DRY ? '(DRY RUN)' : ''}\n`)

  const vehicle = await db.vehicle.findUnique({
    where: { plate: PLATE },
    include: { assignments: { orderBy: { startDate: 'asc' } } },
  })
  if (!vehicle) throw new Error(`No existe ${PLATE}. Corre \`npm run seed\`.`)
  const owner = await db.user.findFirst({ where: { role: 'OWNER' } })
  if (!owner) throw new Error('No hay usuario OWNER.')

  // ─────────────────────────── 1. Partir la asignación ───────────────────────────
  console.log('1) Asignación:')
  let current = vehicle.assignments.find((a) => a.weeklyRate === WEEKLY_QUOTA && a.isCurrent)
  if (current) {
    console.log(`   ya existe asignación vigente a ${money(WEEKLY_QUOTA)} — se salta`)
  } else {
    const old = vehicle.assignments.find((a) => a.isCurrent) ?? vehicle.assignments.at(-1)!
    console.log(`   cerrar asignación ${money(old.weeklyRate)} el 2026-03-14; crear nueva ${money(WEEKLY_QUOTA)} desde ${SPLIT_DATE}`)
    if (!DRY) {
      await db.vehicleAssignment.update({
        where: { id: old.id },
        data: { endDate: isoToDate('2026-03-14'), isCurrent: false },
      })
      current = await db.vehicleAssignment.create({
        data: {
          vehicleId: vehicle.id,
          driverId: old.driverId,
          weeklyRate: WEEKLY_QUOTA,
          adminFee: 0,
          paymentWeekday: old.paymentWeekday,
          startDate: isoToDate(SPLIT_DATE),
          isCurrent: true,
          notes: 'Sociedad 50/50 con Flac/Lucas (Bogotá). Cuota $240.000/semana; todo gasto se divide por mitad. Saldos corridos citados en el chat "Carros bogota" (no cargados como transacción): "$375.000 pendiente", bloque 20-jun "270.000 − 150 grúa − 25 parqueadero + 220 − 160 grúa = 155.000", abonos sin rótulo del 10-jun y 24-jun.',
        },
      })
    }
  }

  // ─────────────────────────── 2. Todos los gastos del carro a la mitad ───────────────────────────
  console.log('\n2) Gastos del carro a la mitad (sociedad 50/50):')
  const spend = await db.transaction.findMany({
    where: { vehicleId: vehicle.id, source: 'import:excel', kind: { in: ['EXPENSE', 'MAINTENANCE'] } },
    orderBy: { date: 'asc' },
  })
  let halvedN = 0
  let halvedSaved = 0
  for (const tx of spend) {
    const n = tx.notes ?? ''
    if (n.includes(HALF_MARK) || n.includes('[corregido')) {
      console.log(`   ${tx.date.toISOString().slice(0, 10)}  ya a la mitad — se salta`)
      continue
    }
    if (YA_MITAD.some((m) => n.includes(m))) {
      console.log(`   ${tx.date.toISOString().slice(0, 10)}  el admin ya lo dividió (${money(tx.amount)}) — se salta`)
      continue
    }
    if (NO_DIVIDIR.some((m) => n.includes(m))) {
      console.log(`   ${tx.date.toISOString().slice(0, 10)}  no es costo compartido (${n.slice(0, 30)}) — se salta`)
      continue
    }
    const special = EXCEL_SPECIAL.find((s) => n.includes(s.match))
    const after = special ? special.after : Math.round(tx.amount / 2)
    const suffix = special ? ` [${special.note} · ${HALF_MARK}]` : ` [${money(tx.amount)} ÷2 · ${HALF_MARK}]`
    console.log(`   ${tx.date.toISOString().slice(0, 10)}  ${money(tx.amount).padStart(9)} → ${money(after).padStart(9)}  ${(n || tx.category || '(sin nota)').slice(0, 45)}`)
    halvedN++
    halvedSaved += tx.amount - after
    if (!DRY) {
      await db.transaction.update({ where: { id: tx.id }, data: { amount: after, notes: n + suffix } })
      await db.maintenance.updateMany({ where: { transactionId: tx.id }, data: { cost: after } })
    }
  }
  console.log(`   → ${halvedN} gastos divididos · −${money(halvedSaved)} en el libro`)

  // ─────────────────────────── 3. Recomputar cuotas semanales 2026 ───────────────────────────
  console.log('\n3) Cuotas semanales 2026 (base 300k → 240k):')
  const charges2026 = await db.weeklyCharge.findMany({
    where: { vehicleId: vehicle.id, weekStart: { gte: isoToDate('2026-01-01') } },
    include: { payments: { select: { amount: true } }, adjustments: { select: { amount: true } } },
    orderBy: { weekStart: 'asc' },
  })
  for (const wc of charges2026) {
    if (wc.baseAmount === WEEKLY_QUOTA) {
      console.log(`   ${wc.weekStart.toISOString().slice(0, 10)} ya en base ${money(WEEKLY_QUOTA)} — se salta`)
      continue
    }
    const adj = wc.adjustments.reduce((s, a) => s + a.amount, 0)
    const paid = wc.payments.reduce((s, p) => s + p.amount, 0)
    const amountDue = WEEKLY_QUOTA + adj
    const status = paid <= 0 ? 'PENDING' : paid >= amountDue ? 'PAID' : 'PARTIAL'
    console.log(`   ${wc.weekStart.toISOString().slice(0, 10)}  base→${money(WEEKLY_QUOTA)}  due→${money(amountDue)}  paid=${money(paid)}  ${wc.status}→${status}`)
    if (!DRY) {
      await db.weeklyCharge.update({
        where: { id: wc.id },
        data: { baseAmount: WEEKLY_QUOTA, amountDue, status, ...(current ? { assignmentId: current.id } : {}) },
      })
    }
  }

  // ─────────────────────────── 4. Movimientos del chat ───────────────────────────
  console.log('\n4) Movimientos del chat (source=' + SOURCE + '):')
  const existingWa = await db.transaction.count({ where: { vehicleId: vehicle.id, source: SOURCE } })
  let doWa = true
  if (existingWa > 0) {
    if (!FORCE) {
      console.log(`   ⚠ ya hay ${existingWa} transacciones source='${SOURCE}' para ${PLATE}. Usa --force para rehacer. (Pasos 1–3 y 5 sí corren.)`)
      doWa = false
    } else if (!DRY) {
      console.log(`   --force: borrando ${existingWa} previas…`)
      const txs = await db.transaction.findMany({ where: { vehicleId: vehicle.id, source: SOURCE }, select: { id: true } })
      const ids = txs.map((t) => t.id)
      await db.documentLink.deleteMany({ where: { transactionId: { in: ids } } })
      await db.maintenance.deleteMany({ where: { transactionId: { in: ids } } })
      await db.transaction.deleteMany({ where: { id: { in: ids } } })
      await db.weeklyCharge.deleteMany({ where: { vehicleId: vehicle.id, payments: { none: {} }, amountPaid: 0 } })
    }
  }

  let paySum = 0
  let spendSum = 0
  if (doWa) {
    const assignment = current ?? (await db.vehicleAssignment.findFirst({ where: { vehicleId: vehicle.id, isCurrent: true } }))

    console.log('   Pagos:')
    for (const p of PAYMENTS) {
      console.log(`      ${p.date}  ${money(p.amount).padStart(10)}  [${p.conf}]  ${p.note}`)
      paySum += p.amount
      if (DRY) continue
      const date = isoToDate(p.date)
      const weekStart = isoWeekStart(date)
      const wc = await db.weeklyCharge.upsert({
        where: { assignmentId_weekStart: { assignmentId: assignment!.id, weekStart } },
        update: {},
        create: {
          assignmentId: assignment!.id,
          vehicleId: vehicle.id,
          driverId: assignment!.driverId,
          weekStart,
          baseAmount: WEEKLY_QUOTA,
          adjustmentsTotal: 0,
          amountDue: WEEKLY_QUOTA,
        },
      })
      await db.transaction.create({
        data: {
          vehicleId: vehicle.id,
          driverId: assignment!.driverId,
          assignmentId: assignment!.id,
          weeklyChargeId: wc.id,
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
      const paid = (await db.transaction.aggregate({ where: { weeklyChargeId: wc.id }, _sum: { amount: true } }))._sum.amount ?? 0
      await db.weeklyCharge.update({
        where: { id: wc.id },
        data: { amountPaid: paid, status: paid <= 0 ? 'PENDING' : paid >= wc.amountDue ? 'PAID' : 'PARTIAL' },
      })
    }

    console.log('   Gastos / mantenimientos (mitad de Cale):')
    for (const s of SPEND) {
      console.log(`      ${s.date}  ${s.kind.padEnd(11)} ${money(s.amount).padStart(10)}  [${s.conf}]  ${s.category ?? '—'} · ${s.note}`)
      spendSum += s.amount
      if (DRY) continue
      const date = isoToDate(s.date)
      const tx = await db.transaction.create({
        data: {
          vehicleId: vehicle.id,
          date,
          kind: s.kind,
          direction: 'OUT' as TxDirection,
          amount: s.amount,
          pendingAmount: 0,
          category: s.category,
          notes: `${TAG} ${s.note}`,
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
  }

  // ─────────────────────────── 5. SOAT / tecno ───────────────────────────
  console.log('\n5) SOAT / tecno de BCP-242:')
  for (const d of VEHICLE_DOCS) {
    const existing = await db.vehicleDocument.findFirst({ where: { vehicleId: vehicle.id, docKind: d.kind } })
    const expiry = isoToDate(d.expiry)
    const already = existing && existing.expiryDate && existing.expiryDate.toISOString().slice(0, 10) === d.expiry
    console.log(`   ${d.kind}: ${existing?.expiryDate?.toISOString().slice(0, 10) ?? '—'} → ${d.expiry}${already ? '  (ya está — se salta)' : ''}   [${d.note}]`)
    if (DRY || already) continue
    if (existing) await db.vehicleDocument.update({ where: { id: existing.id }, data: { expiryDate: expiry } })
    else await db.vehicleDocument.create({ data: { vehicleId: vehicle.id, docKind: d.kind, expiryDate: expiry } })
  }
  console.log('   (informativo, NO se aplica) fechas que dio Flac de los otros carros:')
  for (const line of OTHER_DOCS_INFO) console.log(`      ${line}`)

  // ─────────────────────────── Resumen ───────────────────────────
  console.log('\n  ─────────────────────────────')
  if (doWa) {
    console.log(`  Pagos WhatsApp        : ${PAYMENTS.length}  (${money(paySum)})`)
    console.log(`  Gastos/mant. WhatsApp : ${SPEND.length}  (${money(spendSum)})`)
    console.log(`  Efecto en SUM(amount) : +${money(paySum + spendSum)} (WhatsApp)`)
  }
  console.log(`  Gastos del carro a la mitad: −${money(halvedSaved)} en SUM WHERE source='import:excel'`)

  if (DRY) {
    console.log('\n  (dry run) No se escribió nada.')
  } else {
    const excel = await db.transaction.aggregate({ where: { source: 'import:excel' }, _sum: { amount: true } })
    console.log(`\n✅ Escrito. SUM source='import:excel' ahora = ${money(excel._sum.amount ?? 0)}.`)
  }
}

main()
  .catch((e) => {
    console.error('❌ Import falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
