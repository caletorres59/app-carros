// Aplica las cuotas reales confirmadas por Cale (30-ago-2026) sobre las
// asignaciones VIGENTES ya existentes — sin recrearlas — y recalcula las
// WeeklyCharge de cada una (baseAmount / amountDue / status).
//
// Regla: `weeklyRate` = lo que le LLEGA a Cale cada semana. Sara siempre descuenta
// sus $60.000 antes de consignar, así que el registro semanal de $270.000 ES la
// semana saldada. `adminFee` queda como dato informativo.
//
//   npm run cuotas:reales -- --dry-run   → informe, no escribe
//   npm run cuotas:reales                → escribe
//
// Idempotente: si la asignación ya tiene la cuota correcta, no toca nada.

import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')
const money = (n: number) => `$${n.toLocaleString('es-CO')}`

type CuotaReal = { plate: string; weeklyRate: number; adminFee: number; note: string }

const CUOTAS: CuotaReal[] = [
  {
    plate: 'BCP-242',
    weeklyRate: 240_000,
    adminFee: 0,
    note: 'Sociedad 50/50 con Flac/Lucas (Bogotá). Cuota $240.000/semana; todo gasto se divide por mitad.',
  },
  {
    plate: 'BOV-856',
    weeklyRate: 270_000,
    adminFee: 60_000,
    note: 'Cuota confirmada por Cale (ago-2026): $270.000 le llegan a Cale (bruta $330.000 − $60.000 que retiene Sara).',
  },
  {
    plate: 'BYK-745',
    weeklyRate: 270_000,
    adminFee: 60_000,
    note: 'Cuota confirmada por Cale (ago-2026): $270.000 le llegan a Cale (bruta $330.000 − $60.000 que retiene Sara).',
  },
  {
    plate: 'CVD-343',
    weeklyRate: 270_000,
    adminFee: 60_000,
    note: 'Cuota confirmada por Cale (ago-2026): $270.000 le llegan a Cale (bruta $330.000 − $60.000 que retiene Sara).',
  },
]

async function main() {
  console.log(`▶ Cuotas reales ${DRY ? '(DRY RUN)' : ''}\n`)

  for (const c of CUOTAS) {
    const vehicle = await db.vehicle.findUnique({ where: { plate: c.plate } })
    if (!vehicle) {
      console.log(`  ⚠ ${c.plate} no existe — se salta`)
      continue
    }
    const assignment = await db.vehicleAssignment.findFirst({
      where: { vehicleId: vehicle.id, isCurrent: true },
    })
    if (!assignment) {
      console.log(`  ⚠ ${c.plate} sin asignación vigente — se salta`)
      continue
    }

    const rateChanged = assignment.weeklyRate !== c.weeklyRate
    const feeChanged = assignment.adminFee !== c.adminFee
    console.log(
      `  ${c.plate}: cuota ${money(assignment.weeklyRate)}→${money(c.weeklyRate)}` +
        ` · fee ${money(assignment.adminFee)}→${money(c.adminFee)}` +
        `${rateChanged || feeChanged ? '' : '  (ya está)'}`,
    )

    if (!DRY && (rateChanged || feeChanged || assignment.notes !== c.note)) {
      await db.vehicleAssignment.update({
        where: { id: assignment.id },
        data: { weeklyRate: c.weeklyRate, adminFee: c.adminFee, notes: c.note },
      })
    }

    if (!rateChanged) continue

    // Recalcular las WeeklyCharge de esta asignación con la nueva base.
    const charges = await db.weeklyCharge.findMany({
      where: { assignmentId: assignment.id },
      include: { payments: { select: { amount: true, deletedAt: true } } },
      orderBy: { weekStart: 'asc' },
    })
    let n = 0
    for (const wc of charges) {
      const amountDue = c.weeklyRate + wc.adjustmentsTotal
      const paid = wc.payments.filter((p) => !p.deletedAt).reduce((s, p) => s + p.amount, 0)
      const status = paid <= 0 ? 'PENDING' : paid >= amountDue ? 'PAID' : 'PARTIAL'
      if (!DRY) {
        await db.weeklyCharge.update({
          where: { id: wc.id },
          data: { baseAmount: c.weeklyRate, amountDue, amountPaid: paid, status },
        })
      }
      n++
    }
    console.log(`     → ${n} cuotas semanales recalculadas a base ${money(c.weeklyRate)}`)
  }

  console.log(DRY ? '\n  (dry run) No se escribió nada.' : '\n✅ Cuotas reales aplicadas.')
}

main()
  .catch((e) => {
    console.error('❌ Falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
