// Dinero: pesos colombianos como entero, sin decimales. Nunca Float.
// El formateo para UI vive en src/lib/utils.ts (formatCurrency); aquí solo lógica pura.

export type Pesos = number

export function sumPesos(values: readonly Pesos[]): Pesos {
  return values.reduce((acc, v) => acc + (v ?? 0), 0)
}

/** Convierte texto de monto ("$ 270.000", "270,000", "$-") a entero de pesos. */
export function parsePesos(raw: string | number | null | undefined): Pesos {
  if (raw == null) return 0
  if (typeof raw === 'number') return Math.round(raw)
  const digits = raw.replace(/[^\d-]/g, '')
  if (!digits || digits === '-') return 0
  return parseInt(digits, 10) || 0
}

/** Reparte un total en n partes enteras cuya suma es exactamente el total. */
export function splitPesos(total: Pesos, n: number): Pesos[] {
  if (n <= 0) return []
  const base = Math.floor(total / n)
  const rest = total - base * n
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0))
}
