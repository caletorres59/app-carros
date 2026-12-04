import { db } from '@/lib/db'
import { toCalendarISO } from '@/domain/date'

export type FeedTipo = 'pago' | 'gasto' | 'novedad'

export interface FeedItem {
  id: string
  tipo: FeedTipo
  at: string // ISO datetime — cuándo se registró
  titulo: string
  detalle: string
  monto: number | null
  href: string
}

const nombre = (d: { firstName: string; lastName: string } | null) =>
  d ? `${d.firstName} ${d.lastName}`.trim() : ''

/** Últimos movimientos (pagos, gastos, novedades) para el feed del dashboard,
 *  ordenados por cuándo se registraron. */
export async function getFeed(take = 30): Promise<FeedItem[]> {
  const [txs, novedades] = await Promise.all([
    db.transaction.findMany({
      where: { deletedAt: null, kind: { in: ['PAYMENT', 'EXPENSE', 'MAINTENANCE'] } },
      orderBy: { createdAt: 'desc' },
      take,
      include: {
        vehicle: { select: { plate: true } },
        driver: { select: { firstName: true, lastName: true } },
      },
    }),
    db.novedad.findMany({
      orderBy: { createdAt: 'desc' },
      take,
      include: { vehicle: { select: { plate: true } } },
    }),
  ])

  const items: FeedItem[] = [
    ...txs.map((t): FeedItem => ({
      id: t.id,
      tipo: t.kind === 'PAYMENT' ? 'pago' : 'gasto',
      at: t.createdAt.toISOString(),
      titulo:
        t.kind === 'PAYMENT'
          ? `Pago ${t.vehicle.plate}${nombre(t.driver) ? ` · ${nombre(t.driver)}` : ''}`
          : `Gasto ${t.vehicle.plate}${t.category ? ` · ${t.category}` : ''}`,
      detalle: t.notes ?? '',
      monto: t.amount,
      href: t.kind === 'PAYMENT' ? '/pagos/historial' : '/transactions',
    })),
    ...novedades.map((n): FeedItem => ({
      id: n.id,
      tipo: 'novedad',
      at: n.createdAt.toISOString(),
      titulo: `Novedad ${n.vehicle.plate}`,
      detalle: n.description.slice(0, 80),
      monto: null,
      href: `/novedades/${n.id}`,
    })),
  ]

  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, take)
}

/** Fecha (YYYY-MM-DD) — helper para el cliente. */
export { toCalendarISO }
