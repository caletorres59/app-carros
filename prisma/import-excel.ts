// Importa el histórico de HdvCarros/Carros.xlsx → base de datos.
//   hoja "BASE DE DATOS PRINCIPAL":
//     PLACA · ALIAS · FECHA · KILOMETROS · TIPO DE OPERACIÓN · TIPO DE MANTENIMIENTO ·
//     VALOR · VALOR PENDIENTE · OBSERVACION
//
//   INGRESO      → Transaction(kind=PAYMENT, direction=IN)   + liga WeeklyCharge
//   GASTO        → Transaction(kind=EXPENSE, direction=OUT)
//   MANTENIMIENTO→ Transaction(kind=MAINTENANCE, direction=OUT) + Maintenance
//
// Idempotente: aborta si ya hay transacciones source='import:excel' (usar --force para rehacer).
// Al terminar verifica que SUM(amount) === 43.555.700.

import path from 'node:path'
import ExcelJS from 'exceljs'
import type { TxKind, TxDirection } from '@prisma/client'
import { calendarDate, isoWeekStart, toCalendarISO } from '../src/domain/date'
import { makeClient } from './_client'

const db = makeClient()
const FORCE = process.argv.includes('--force')
const XLSX = path.join(process.cwd(), 'HdvCarros', 'Carros.xlsx')
const EXPECTED_TOTAL = 43_555_700

const PLATE_MAP: Record<string, string> = {
  BCP242: 'BCP-242',
  BOV856: 'BOV-856',
  BYK745: 'BYK-745',
  CVD343: 'CVD-343',
  BPN190: 'BPN-190',
}

const KIND_MAP: Record<string, { kind: TxKind; direction: TxDirection }> = {
  INGRESO: { kind: 'PAYMENT', direction: 'IN' },
  GASTO: { kind: 'EXPENSE', direction: 'OUT' },
  MANTENIMIENTO: { kind: 'MAINTENANCE', direction: 'OUT' },
}

type Row = {
  rowNum: number
  plate: string | null
  date: Date | null
  km: number | null
  op: string | null
  maintType: string | null
  value: number
  pending: number
  notes: string | null
}

function toInt(v: unknown): number {
  if (v == null) return 0
  if (typeof v === 'number') return Math.round(v)
  const d = String(v).replace(/[^\d-]/g, '')
  return d && d !== '-' ? parseInt(d, 10) || 0 : 0
}

function cellDate(v: unknown): Date | null {
  if (v instanceof Date) return v
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400 * 1000))
  return null
}

function cellText(v: unknown): string | null {
  if (v == null) return null
  if (typeof v === 'object' && v !== null && 'text' in v) return String((v as { text: string }).text).trim() || null
  const s = String(v).trim()
  return s || null
}

/** Categoría de mantenimiento a partir del texto libre. */
function maintCategory(text: string | null): string {
  const t = (text || '').toUpperCase()
  if (/ACEITE/.test(t)) return 'Cambio de aceite'
  if (/LLANTA|RIN/.test(t)) return 'Llantas'
  if (/FRENO|PASTILLA/.test(t)) return 'Frenos'
  if (/CORREA|DISTRIBUCION|RETEN|BOMBA DE AGUA/.test(t)) return 'Distribución'
  if (/AMORTIGUAD|TIJERA|ROTULA|SUSPENSION|MUÑECO|MUNECO/.test(t)) return 'Suspensión'
  if (/BATERIA|BOMBILLO|ELECTRIC|CHAPA/.test(t)) return 'Eléctrico'
  if (/TECNO|REVISION TECNOMECANICA/.test(t)) return 'Tecnomecánica'
  if (/LAVAD|PARQUEADERO/.test(t)) return 'Lavado / parqueadero'
  return 'Otro'
}

async function main() {
  console.log('▶ Import Excel — Carros.xlsx\n')

  const existing = await db.transaction.count({ where: { source: 'import:excel' } })
  if (existing > 0) {
    if (!FORCE) {
      console.log(`⚠ Ya hay ${existing} transacciones source='import:excel'. Usa --force para rehacer.`)
      process.exit(0)
    }
    console.log(`  --force: borrando ${existing} transacciones previas del import…`)
    const txs = await db.transaction.findMany({ where: { source: 'import:excel' }, select: { id: true } })
    const ids = txs.map((t) => t.id)
    await db.documentLink.deleteMany({ where: { transactionId: { in: ids } } })
    await db.maintenance.deleteMany({ where: { transactionId: { in: ids } } })
    await db.transaction.deleteMany({ where: { source: 'import:excel' } })
    await db.weeklyCharge.deleteMany({ where: { payments: { none: {} }, amountPaid: 0 } })
  }

  const owner = await db.user.findFirst({ where: { role: 'OWNER' } })
  if (!owner) throw new Error('No hay usuario OWNER. Corre `npm run seed` primero.')

  const vehicles = await db.vehicle.findMany({
    include: { assignments: { where: { isCurrent: true }, take: 1 } },
  })
  const byPlate = new Map(vehicles.map((v) => [v.plate, v]))

  // ── Leer el xlsx ─────────────────────────────────────────────
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(XLSX)
  const ws = wb.getWorksheet('BASE DE DATOS PRINCIPAL')
  if (!ws) throw new Error('No se encontró la hoja "BASE DE DATOS PRINCIPAL"')

  const rows: Row[] = []
  ws.eachRow((row, i) => {
    if (i === 1) return
    const c = (n: number) => row.getCell(n).value
    const rawPlate = cellText(c(1))
    const plate = rawPlate && PLATE_MAP[rawPlate] ? PLATE_MAP[rawPlate] : null
    const op = cellText(c(5))
    const value = toInt(c(7))
    if (!plate && !op && !value) return // fila vacía
    rows.push({
      rowNum: i,
      plate,
      date: cellDate(c(3)),
      km: toInt(c(4)) || null,
      op,
      maintType: cellText(c(6)),
      value,
      pending: toInt(c(8)),
      notes: cellText(c(9)),
    })
  })

  // ── Procesar ─────────────────────────────────────────────────
  let imported = 0
  let workedDays = 0
  let adjustments = 0
  const skipped: string[] = []
  const kmByVehicle = new Map<string, number>()
  const chargeCache = new Map<string, string>() // `${vehicleId}:${weekISO}` → weeklyChargeId
  const byMonth = new Map<string, number>()

  for (const r of rows) {
    if (!r.plate) {
      skipped.push(`fila ${r.rowNum}: sin placa válida (${r.notes ?? '—'})`)
      continue
    }
    const vehicle = byPlate.get(r.plate)
    if (!vehicle) {
      skipped.push(`fila ${r.rowNum}: placa ${r.plate} no está en la BD`)
      continue
    }
    if (!r.date) {
      skipped.push(`fila ${r.rowNum}: sin fecha`)
      continue
    }
    if (!r.op || !KIND_MAP[r.op]) {
      skipped.push(`fila ${r.rowNum}: operación desconocida "${r.op}"`)
      continue
    }

    const date = calendarDate(r.date.getUTCFullYear(), r.date.getUTCMonth() + 1, r.date.getUTCDate())
    const notes = r.notes && r.notes !== 'SIN OBSERVACION' ? r.notes : null
    const assignment = vehicle.assignments[0] ?? null

    // ── Casos especiales (valor 0 / nulo) ──
    if (r.value <= 0) {
      if (r.op === 'INGRESO' && /NO TRABAJO/i.test(r.notes ?? '')) {
        await db.workedDay.upsert({
          where: { vehicleId_date: { vehicleId: vehicle.id, date } },
          update: { status: 'NOT_WORKED' },
          create: {
            vehicleId: vehicle.id, date, status: 'NOT_WORKED',
            notes: 'Importado del Excel: NO TRABAJO', createdById: owner.id,
          },
        })
        workedDays++
        continue
      }
      if (r.pending > 0) {
        // "QUEDA OK": el pendiente se marca como saldado
        await db.transaction.create({
          data: {
            vehicleId: vehicle.id,
            driverId: assignment?.driverId ?? null,
            assignmentId: assignment?.id ?? null,
            date, kind: 'ADJUSTMENT', direction: 'IN', amount: 0, pendingAmount: 0,
            notes: `Pendiente de $${r.pending.toLocaleString('es-CO')} saldado${notes ? ` — ${notes}` : ''}`,
            source: 'import:excel', createdById: owner.id,
          },
        })
        adjustments++
        continue
      }
      skipped.push(`fila ${r.rowNum}: ${r.op} con valor 0 (${r.notes ?? '—'})`)
      continue
    }

    const { kind, direction } = KIND_MAP[r.op]

    // ── WeeklyCharge para pagos ──
    let weeklyChargeId: string | null = null
    if (kind === 'PAYMENT' && assignment) {
      const weekStart = isoWeekStart(date)
      const weekISO = toCalendarISO(weekStart)
      const cacheKey = `${vehicle.id}:${weekISO}`
      weeklyChargeId = chargeCache.get(cacheKey) ?? null
      if (!weeklyChargeId) {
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
        chargeCache.set(cacheKey, wc.id)
      }
    }

    // ── Transacción ──
    const category = kind === 'MAINTENANCE' ? maintCategory(r.maintType ?? r.notes) : null
    const tx = await db.transaction.create({
      data: {
        vehicleId: vehicle.id,
        driverId: kind === 'PAYMENT' ? (assignment?.driverId ?? null) : null,
        assignmentId: kind === 'PAYMENT' ? (assignment?.id ?? null) : null,
        weeklyChargeId,
        date, kind, direction,
        amount: r.value,
        pendingAmount: r.pending,
        category,
        odometerKm: r.km,
        notes,
        source: 'import:excel',
        createdById: owner.id,
      },
    })
    imported++

    const mk = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
    byMonth.set(mk, (byMonth.get(mk) ?? 0) + r.value)

    if (kind === 'MAINTENANCE') {
      await db.maintenance.create({
        data: {
          vehicleId: vehicle.id,
          transactionId: tx.id,
          date,
          odometerKm: r.km,
          category: category ?? 'Otro',
          description: r.notes ?? category ?? 'Mantenimiento',
          cost: r.value,
          createdById: owner.id,
        },
      })
    }

    if (r.km) {
      kmByVehicle.set(vehicle.id, Math.max(kmByVehicle.get(vehicle.id) ?? 0, r.km))
    }
  }

  // ── Recalcular cuotas semanales (amountPaid / status) ──
  const charges = await db.weeklyCharge.findMany({ include: { payments: true } })
  for (const wc of charges) {
    const paid = wc.payments.reduce((s, p) => s + p.amount, 0)
    const status =
      paid <= 0 ? 'PENDING' : paid >= wc.amountDue ? 'PAID' : 'PARTIAL'
    await db.weeklyCharge.update({ where: { id: wc.id }, data: { amountPaid: paid, status } })
  }

  // ── Actualizar km de vehículos ──
  for (const [vehicleId, km] of kmByVehicle) {
    const v = vehicles.find((x) => x.id === vehicleId)!
    if (!v.currentKm || km > v.currentKm) {
      await db.vehicle.update({ where: { id: vehicleId }, data: { currentKm: km } })
    }
  }

  // ── Verificación ─────────────────────────────────────────────
  const agg = await db.transaction.aggregate({
    where: { source: 'import:excel', deletedAt: null },
    _sum: { amount: true },
    _count: true,
  })
  const total = agg._sum.amount ?? 0

  console.log(`  Transacciones importadas : ${imported}`)
  console.log(`  Días no trabajados       : ${workedDays}`)
  console.log(`  Ajustes (pendientes)     : ${adjustments}`)
  console.log(`  Cuotas semanales creadas : ${charges.length}`)
  console.log(`  Filas omitidas           : ${skipped.length}`)
  for (const s of skipped) console.log(`     · ${s}`)

  console.log('\n  Reconciliación por mes (suma de VALOR):')
  for (const [m, v] of [...byMonth].sort()) {
    console.log(`     ${m}   $${v.toLocaleString('es-CO').padStart(12)}`)
  }

  console.log(`\n  TOTAL importado : $${total.toLocaleString('es-CO')}`)
  console.log(`  TOTAL esperado  : $${EXPECTED_TOTAL.toLocaleString('es-CO')}`)
  if (total === EXPECTED_TOTAL) {
    console.log('\n✅ Reconciliación OK — el financiero cuadra al peso.')
  } else {
    console.log(`\n❌ DESCUADRE de $${(total - EXPECTED_TOTAL).toLocaleString('es-CO')}`)
    process.exitCode = 1
  }
}

main()
  .catch((e) => {
    console.error('❌ Import falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
