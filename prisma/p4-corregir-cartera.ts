// Corrección post-P4 (Cale, 30-ago): la cartera cuenta SOLO lo real que hay en
// los archivos, nada inflado.
//   1. Borra las WeeklyCharge generadas sin ningún pago (el backfill histórico).
//   2. BYK-745: las cuotas históricas vuelven a base $255.000 (era $255k y subió
//      a $270k; la cuota nueva rige de aquí en adelante).
//   3. Regenera solo la semana en curso para cada asignación vigente.
//
//   npm run p4:corregir -- --dry-run
//   npm run p4:corregir

import { generateWeeklyCharges } from '../src/lib/services/charges'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')
const money = (n: number) => `$${n.toLocaleString('es-CO')}`

async function main() {
  console.log(`▶ Corregir cartera ${DRY ? '(DRY RUN)' : ''}\n`)

  // 1. Cuotas semanales sin ningún pago = backfill que no queremos.
  const huerfanas = await db.weeklyCharge.findMany({
    where: { payments: { none: {} } },
    select: { id: true, vehicleId: true },
  })
  console.log(`1) WeeklyCharge sin pagos (a borrar): ${huerfanas.length}`)
  if (!DRY && huerfanas.length > 0) {
    const ids = huerfanas.map((w) => w.id)
    await db.chargeAdjustment.deleteMany({ where: { weeklyChargeId: { in: ids } } })
    await db.weeklyCharge.deleteMany({ where: { id: { in: ids } } })
  }

  // 2. BYK-745: cuotas históricas a base $255.000.
  const byk = await db.vehicle.findUnique({ where: { plate: 'BYK-745' } })
  if (byk) {
    const charges = await db.weeklyCharge.findMany({
      where: { vehicleId: byk.id },
      include: { payments: { where: { deletedAt: null }, select: { amount: true } } },
    })
    let n = 0
    for (const wc of charges) {
      if (wc.baseAmount === 255_000) continue
      const amountDue = 255_000 + wc.adjustmentsTotal
      const paid = wc.payments.reduce((s, p) => s + p.amount, 0)
      const status = wc.status === 'WAIVED' ? 'WAIVED' : paid <= 0 ? 'PENDING' : paid >= amountDue ? 'PAID' : 'PARTIAL'
      if (!DRY) {
        await db.weeklyCharge.update({ where: { id: wc.id }, data: { baseAmount: 255_000, amountDue, amountPaid: paid, status } })
      }
      n++
    }
    console.log(`2) BYK-745: ${n} cuotas históricas → base ${money(255_000)}`)
  }

  // 3. Regenerar solo la semana en curso.
  const before = await db.weeklyCharge.count()
  const res = await generateWeeklyCharges({ weeksBack: 0, dryRun: DRY }, db)
  console.log(`3) Semana en curso: ${res.created} cuota(s) ${DRY ? 'a crear' : 'creada(s)'}`)

  const after = await db.weeklyCharge.count()
  console.log(`\n  Total WeeklyCharge: ${before}${DRY ? '' : ` → ${after}`}`)
  console.log(DRY ? '\n  (dry run) No se escribió nada.' : '\n✅ Listo.')
}

main()
  .catch((e) => {
    console.error('❌ Falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
