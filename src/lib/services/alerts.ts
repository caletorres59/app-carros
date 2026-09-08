import { db } from '@/lib/db'
import { daysUntil } from '@/domain/date'
import { getCarteraSemanal } from '@/lib/services/payments'
import { generateWeeklyCharges } from '@/lib/services/charges'
import { notifyOwnerAdminOnce } from '@/lib/notify'
import { VEHICLE_DOC_KIND_LABEL } from '@/domain/labels'

// Barrido de alertas (P7). Se corre a diario (Vercel Cron → POST /api/alerts/sweep,
// o `npm run alertas:generate`). Genera avisos in-app idempotentes para:
//   • doc.expiring   — SOAT / tecnomecánica / póliza por vencer (30 / 15 / 7 días) o vencida
//   • payment.overdue — cuota de la semana en curso sin pagar pasado el día de pago
//
// Idempotencia: cada aviso lleva un `dedupeKey`; `notifyOwnerAdminOnce` no lo
// vuelve a crear si ya existe. Un documento avisa a lo sumo una vez por umbral.

const STALE_DAYS = 120 // fechas vencidas hace más de esto = datos viejos del seed, se ignoran
const OVERDUE_GRACE_DAYS = 2 // días de atraso a partir de los cuales se avisa

export interface AlertSweepResult {
  docExpiring: number
  overdue: number
  total: number
}

/** Umbral (bucket) al que pertenece un doc según los días que faltan para vencer. */
function expiryBucket(dias: number): { key: string; label: string } | null {
  if (dias < 0) return { key: 'venc', label: `vencido hace ${-dias} día${-dias === 1 ? '' : 's'}` }
  if (dias <= 7) return { key: '7', label: `vence en ${dias} día${dias === 1 ? '' : 's'}` }
  if (dias <= 15) return { key: '15', label: `vence en ${dias} días` }
  if (dias <= 30) return { key: '30', label: `vence en ${dias} días` }
  return null
}

async function sweepDocExpiring(): Promise<number> {
  const docs = await db.vehicleDocument.findMany({
    where: { expiryDate: { not: null } },
    include: { vehicle: { select: { plate: true, deletedAt: true } } },
  })

  let created = 0
  for (const d of docs) {
    if (!d.expiryDate || d.vehicle.deletedAt) continue
    const dias = daysUntil(d.expiryDate)
    if (dias < -STALE_DAYS) continue
    const bucket = expiryBucket(dias)
    if (!bucket) continue

    const label = VEHICLE_DOC_KIND_LABEL[d.docKind] ?? d.docKind
    const n = await notifyOwnerAdminOnce({
      type: 'doc.expiring',
      dedupeKey: `${d.id}:${bucket.key}`,
      title: `${label} de ${d.vehicle.plate} ${bucket.label}`,
      href: `/vehicles/${encodeURIComponent(d.vehicle.plate)}`,
      body: `Documento legal del vehículo ${d.vehicle.plate}. Renovar antes del vencimiento.`,
    })
    if (n > 0) created++
  }
  return created
}

async function sweepOverdue(): Promise<number> {
  const cartera = await getCarteraSemanal()
  let created = 0
  for (const fila of cartera.filas) {
    if (!fila.weeklyChargeId || fila.falta <= 0) continue
    if (fila.diasDeAtraso < OVERDUE_GRACE_DAYS) continue

    const n = await notifyOwnerAdminOnce({
      type: 'payment.overdue',
      dedupeKey: fila.weeklyChargeId,
      title: `${fila.plate}${fila.conductor ? ` · ${fila.conductor}` : ''} no ha pagado la semana (${fila.diasDeAtraso} días de atraso)`,
      href: '/pagos',
      body: `Falta registrar el pago de la cuota de la semana en curso.`,
    })
    if (n > 0) created++
  }
  return created
}

/** Corre el barrido completo. Devuelve cuántos avisos NUEVOS se crearon.
 *  Antes de barrer, genera las WeeklyCharge que falten desde el último pago de
 *  cada asignación vigente (así la deuda se acumula sola día a día). */
export async function runAlertSweep(): Promise<AlertSweepResult> {
  await generateWeeklyCharges({ fromLastPayment: true }).catch(() => undefined)
  const [docExpiring, overdue] = await Promise.all([sweepDocExpiring(), sweepOverdue()])
  return { docExpiring, overdue, total: docExpiring + overdue }
}
