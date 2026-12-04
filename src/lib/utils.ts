import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Formatea montos en pesos colombianos: 270000 → "$270.000"
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

// Formatea fecha larga: "2026-04-17" → "17 abr 2026"
// Las fechas del dominio son de calendario (columnas @db.Date, o mediodía UTC via
// domain/date). Se formatean en UTC para no correrlas un día en zona -05.
export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date))
}

// Formatea fecha corta: "2026-04-17" → "17/04/26"
export function formatDateShort(date: string | Date): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(date))
}

// Nombre del mes en español: 4 → "Abril"
export function getMonthName(month: number): string {
  return new Intl.DateTimeFormat('es-CO', { month: 'long' }).format(
    new Date(2026, month - 1, 1)
  )
}

// Parsea monto desde string del Sheet: " $270,000 " → 270000
export function parseCurrencyFromSheet(value: string): number {
  if (!value) return 0
  return parseInt(value.replace(/[$,.\s]/g, '').replace(/\./g, ''), 10) || 0
}

// Parsea fecha desde el Sheet: "4/17/2026" → "2026-04-17"
export function parseDateFromSheet(value: string): string {
  if (!value) return ''
  const [month, day, year] = value.split('/')
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

// Normaliza texto para búsqueda: minúsculas y sin tildes.
// "Batería" → "bateria". Útil para filtros insensibles a acentos/mayúsculas.
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

// Normaliza una placa para comparar/buscar: sin espacios ni guiones, mayúsculas,
// reinsertando el guión estándar (3 letras + 3 números) si aplica.
// "bov 856" / "bov856" / "BOV-856" → "BOV-856"
export function normalizePlate(value: string): string {
  const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (/^[A-Z]{3}\d{3}$/.test(clean)) return `${clean.slice(0, 3)}-${clean.slice(3)}`
  return clean
}

// Normaliza un código de acceso rápido: mayúsculas, solo letras y números.
// "abc 123" / "abc-123" → "ABC123"
export function normalizeAccessCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

// Genera un código de acceso legible (sin caracteres ambiguos: 0/O, 1/I).
export function generateAccessCode(length = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < length; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)]
  return out
}

// Días hasta una fecha (para alertas de vencimiento)
export function daysUntil(date: string | Date): number {
  const target = new Date(date)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}
