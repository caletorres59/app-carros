import { estadoVencimiento, type EstadoVencimiento } from '@/domain/date'
import { ESTADO_VENCIMIENTO_LABEL } from '@/domain/labels'
import { formatDate, cn } from '@/lib/utils'
import { ShieldCheck, ShieldAlert, ShieldX, ShieldQuestion } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

const STYLE: Record<EstadoVencimiento, { pill: string; icon: LucideIcon; tone: string }> = {
  VIGENTE: { pill: 'bg-emerald-100 text-emerald-800', icon: ShieldCheck, tone: 'text-emerald-600' },
  POR_VENCER: { pill: 'bg-amber-100 text-amber-800', icon: ShieldAlert, tone: 'text-amber-600' },
  VENCIDO: { pill: 'bg-red-100 text-red-800', icon: ShieldX, tone: 'text-red-600' },
  SIN_DATO: { pill: 'bg-slate-100 text-slate-600', icon: ShieldQuestion, tone: 'text-slate-400' },
}

function detalle(estado: EstadoVencimiento, dias: number | null, expiry: Date | string | null | undefined): string {
  if (estado === 'SIN_DATO' || dias === null) return 'sin registro'
  const fecha = expiry ? ` (${formatDate(expiry instanceof Date ? expiry : new Date(expiry))})` : ''
  if (dias < 0) return `venció hace ${-dias} día${-dias === 1 ? '' : 's'}${fecha}`
  if (dias === 0) return `vence hoy${fecha}`
  return `vence en ${dias} día${dias === 1 ? '' : 's'}${fecha}`
}

interface BadgeProps {
  expiry: Date | string | null | undefined
}

/** Pill de color con el estado (Vigente / Por vencer / Vencido / Sin registro). */
export function EstadoDocBadge({ expiry }: BadgeProps) {
  const { estado } = estadoVencimiento(expiry)
  return (
    <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', STYLE[estado].pill)}>
      {ESTADO_VENCIMIENTO_LABEL[estado]}
    </span>
  )
}

interface RowProps {
  label: string
  expiry: Date | string | null | undefined
  /** `card` = línea compacta para las tarjetas del listado. `full` = bloque para la ficha. */
  variant?: 'card' | 'full'
}

/** Fila con icono + etiqueta + estado + detalle de fecha. */
export function EstadoDocRow({ label, expiry, variant = 'full' }: RowProps) {
  const { estado, dias } = estadoVencimiento(expiry)
  const s = STYLE[estado]
  const Icon = s.icon

  if (variant === 'card') {
    return (
      <div className="flex items-center gap-2 text-xs">
        <Icon className={cn('h-3.5 w-3.5 shrink-0', s.tone)} />
        <span className="text-muted-foreground">{label}</span>
        <EstadoDocBadge expiry={expiry} />
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 text-sm bg-background rounded-xl px-4 py-3 shadow-sm">
      <Icon className={cn('h-4 w-4 shrink-0', s.tone)} />
      <span className="font-medium">{label}</span>
      <EstadoDocBadge expiry={expiry} />
      <span className="text-xs text-muted-foreground ml-auto">{detalle(estado, dias, expiry)}</span>
    </div>
  )
}
