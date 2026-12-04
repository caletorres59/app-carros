// Motor de cargos semanales — genera la WeeklyCharge de la semana en curso para
// cada asignación vigente (para que la cartera "por cobrar esta semana" y las
// alertas de mora existan). NO backfillea el histórico: la cartera cuenta solo
// lo que hay registrado (decisión de Cale).
//
//   npm run charges:generate                     → genera la semana en curso
//   npm run charges:generate -- --dry-run
//   npm run charges:generate -- --weeks-back=4   → además de la actual, 4 atrás
//   npm run charges:generate -- --from-last-payment → desde el último pago de cada
//                                                     asignación (la deuda se acumula sola)
//   npm run charges:generate -- --vehicle=CVD-343
//
// Idempotente: nunca toca una WeeklyCharge que ya existe.

import { generateWeeklyCharges } from '../src/lib/services/charges'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')
const fromLastPayment = process.argv.includes('--from-last-payment')
const plateArg = process.argv.find((a) => a.startsWith('--vehicle='))?.split('=')[1]
const weeksBack = Number(process.argv.find((a) => a.startsWith('--weeks-back='))?.split('=')[1] ?? 0)

async function main() {
  const alcance = fromLastPayment
    ? 'desde el último pago'
    : `semana actual${weeksBack ? ` + ${weeksBack} atrás` : ''}`
  console.log(`▶ Generar cuotas semanales ${DRY ? '(DRY RUN)' : ''} (${alcance})\n`)

  let vehicleId: string | undefined
  if (plateArg) {
    const v = await db.vehicle.findUnique({ where: { plate: plateArg } })
    if (!v) throw new Error(`No existe el vehículo ${plateArg}`)
    vehicleId = v.id
    console.log(`  Solo ${plateArg}\n`)
  }

  const before = await db.weeklyCharge.count()
  const res = await generateWeeklyCharges({ vehicleId, weeksBack, fromLastPayment, dryRun: DRY }, db)
  const after = await db.weeklyCharge.count()

  console.log(`  Asignaciones vigentes : ${res.assignments}`)
  console.log(`  Semanas ya existentes : ${res.existing}`)
  console.log(`  Semanas ${DRY ? 'a crear' : 'creadas'}      : ${res.created}`)
  console.log(`  Total WeeklyCharge    : ${before}${DRY ? ` → ${before + res.created}` : ` → ${after}`}`)

  if (DRY) console.log('\n  (dry run) No se escribió nada.')
  else console.log('\n✅ Listo.')
}

main()
  .catch((e) => {
    console.error('❌ Falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
