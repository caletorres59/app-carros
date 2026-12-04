// Backfill del origen de los ChargeAdjustment existentes (P9).
//
//   npm run backfill:ajustes
//   npm run backfill:ajustes -- --dry-run
//
// Antes del rework, el gasto descontado de la cuota metía el id de la transacción
// dentro del texto (`… [tx:abc123]`) y no había `kind`. Este script:
//   - `[tx:<id>]` en reason  → setea transactionId + kind (GASTO/MANTENIMIENTO según la tx)
//   - "días no trabajados"   → kind = DIA_NO_TRABAJADO
//   - resto                  → kind = MANUAL (ya es el default)
// y limpia el `[tx:…]` del texto. Idempotente.

import type { ChargeAdjustmentKind } from '@prisma/client'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')

const TX_RE = /\s*\[tx:([a-z0-9]+)\]\s*/i

async function main() {
  console.log(`▶ Backfill origen de ChargeAdjustment ${DRY ? '(DRY RUN)' : ''}\n`)
  const ajustes = await db.chargeAdjustment.findMany({
    select: { id: true, reason: true, kind: true, transactionId: true },
  })

  let conTx = 0
  let diasNoTrab = 0
  let sinCambio = 0

  for (const a of ajustes) {
    const m = a.reason.match(TX_RE)
    let kind: ChargeAdjustmentKind = a.kind
    let transactionId = a.transactionId
    let reason = a.reason

    if (m) {
      transactionId = m[1]
      reason = a.reason.replace(TX_RE, ' ').trim()
      const tx = await db.transaction.findUnique({ where: { id: m[1] }, select: { kind: true } })
      kind = tx?.kind === 'MAINTENANCE' ? 'MANTENIMIENTO' : 'GASTO'
      conTx++
    } else if (/d[ií]as no trabajados/i.test(a.reason)) {
      kind = 'DIA_NO_TRABAJADO'
      diasNoTrab++
    } else {
      sinCambio++
      continue
    }

    if (!DRY) {
      await db.chargeAdjustment.update({
        where: { id: a.id },
        data: { kind, transactionId, reason },
      })
    }
  }

  console.log(`  Total ajustes            : ${ajustes.length}`)
  console.log(`  Ligados a transacción    : ${conTx}`)
  console.log(`  Días no trabajados       : ${diasNoTrab}`)
  console.log(`  Sin cambios (MANUAL)     : ${sinCambio}`)
  console.log(DRY ? '\n  (dry run) No se escribió nada.' : '\n✅ Listo.')
}

main()
  .catch((e) => {
    console.error('❌ Falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
