import { NextRequest, NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { getReporteSemanal } from '@/lib/services/reports-semanal'
import { toCalendarISO } from '@/domain/date'

// GET /api/reports/semanas/csv[?full=1] — descarga el reporte semana a semana.
// Una fila del CSV = una semana. Columnas: semana + (debido, pagado) por carro + total.

function esc(v: string | number): string {
  const s = String(v)
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export async function GET(req: NextRequest) {
  try {
    await requireCan('reports:read')
    const full = req.nextUrl.searchParams.get('full') === '1'
    const data = await getReporteSemanal({ full })

    const header = [
      'semana',
      ...data.vehicles.flatMap((v) => [`${v.plate} debido`, `${v.plate} pagado`, `${v.plate} descuentos`]),
      'total pagado',
    ]
    const rows = data.filas
      .slice()
      .reverse() // más antigua primero para Excel
      .map((f) => [
        toCalendarISO(f.weekStart),
        ...f.celdas.flatMap((c) => [
          c?.amountDue ?? 0,
          c?.amountPaid ?? 0,
          (c?.descuentos ?? []).map((d) => `${d.concepto} ${d.monto}`).join('; '),
        ]),
        f.totalPagado,
      ])

    const csv = [header, ...rows].map((r) => r.map(esc).join(',')).join('\n')
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="reporte-semanal${full ? '-completo' : ''}.csv"`,
      },
    })
  } catch (e) {
    return apiError(e)
  }
}
