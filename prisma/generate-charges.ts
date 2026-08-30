// Motor de cargos semanales — genera las WeeklyCharge que falten para cada
// asignación vigente, semana a semana desde su startDate hasta la semana en curso.
//
// Cale pidió "reconstruir todo el histórico": esto va a crear muchas semanas
// PENDING de 2025 sin registro de pago → la cartera (/desfases) se va a inflar.
// Es esperado; se depura después con ajustes o marcando semanas WAIVED.
//
//   npm run charges:generate -- --dry-run   → informe, no escribe
//   npm run charges:generate                → escribe
//   npm run charges:generate -- --vehicle=CVD-343
//
// Idempotente: nunca toca una WeeklyCharge que ya existe.

import { generateWeeklyCharges } from '../src/lib/services/charges'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')
const plateArg = process.argv.find((a) => a.startsWith('--vehicle='))?.split('=')[1]

async function main() {
  console.log(`▶ Generar cuotas semanales ${DRY ? '(DRY RUN)' : ''}\n`)

  let vehicleId: string | undefined
  if (plateArg) {
    const v = await db.vehicle.findUnique({ where: { plate: plateArg } })
    if (!v) throw new Error(`No existe el vehículo ${plateArg}`)
    vehicleId = v.id
    console.log(`  Solo ${plateArg}\n`)
  }

  const before = await db.weeklyCharge.count()
  const res = await generateWeeklyCharges({ vehicleId, dryRun: DRY }, db)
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
