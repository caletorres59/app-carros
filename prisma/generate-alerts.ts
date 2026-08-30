// Barrido de alertas (P7) — corre a mano lo mismo que el cron de Vercel:
//   npm run alertas:generate
//
// Genera avisos in-app idempotentes para SOAT/tecno por vencer y cuotas en mora.
// Idempotente: no duplica avisos ya creados.

import { runAlertSweep } from '../src/lib/services/alerts'
import { db } from '../src/lib/db'

async function main() {
  console.log('▶ Barrido de alertas\n')
  const res = await runAlertSweep()
  console.log(`  Avisos de documentos por vencer : ${res.docExpiring}`)
  console.log(`  Avisos de cuotas en mora        : ${res.overdue}`)
  console.log(`  Total avisos nuevos             : ${res.total}`)
  console.log('\n✅ Listo.')
}

main()
  .catch((e) => {
    console.error('❌ Falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
