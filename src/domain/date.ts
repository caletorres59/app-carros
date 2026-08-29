// Fechas de calendario sin bug de zona horaria.
//
// Problema: `new Date('2026-04-17')` es medianoche UTC; formatearla en America/Bogota
// (UTC-5) la muestra como 16 abr. Y `new Date(2026, 3, 17)` es medianoche local del
// servidor, que en un deploy en UTC se corre.
//
// Solución: para columnas `@db.Date` guardamos siempre mediodía UTC. Así cualquier
// zona horaria entre UTC-11 y UTC+13 cae en el mismo día calendario.

export const BOGOTA_TZ = 'America/Bogota'

/** 'YYYY-MM-DD' → Date a mediodía UTC (seguro para @db.Date). */
export function parseCalendarDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
}

/** (año, mes 1-12, día) → Date a mediodía UTC. */
export function calendarDate(year: number, month1: number, day: number): Date {
  return new Date(Date.UTC(year, month1 - 1, day, 12, 0, 0))
}

/** Date → 'YYYY-MM-DD' (según sus componentes UTC). */
export function toCalendarISO(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Lunes (00:00 mediodía UTC) de la semana ISO que contiene `date`. */
export function isoWeekStart(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12))
  const day = d.getUTCDay() // 0=domingo … 6=sábado
  const diff = day === 0 ? -6 : 1 - day
  d.setUTCDate(d.getUTCDate() + diff)
  return d
}

/** Primer día del mes (mediodía UTC). */
export function monthStart(year: number, month1: number): Date {
  return new Date(Date.UTC(year, month1 - 1, 1, 12))
}

/** Primer día del mes siguiente (mediodía UTC). */
export function monthEnd(year: number, month1: number): Date {
  return new Date(Date.UTC(year, month1, 1, 12))
}

/** Días de calendario entre hoy y `date` (negativo = ya pasó). */
export function daysUntil(date: Date): number {
  const today = new Date()
  const a = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const b = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  return Math.round((b - a) / 86_400_000)
}
