// Tipos mínimos para los tooltips personalizados de Recharts.
// Recharts no exporta un tipo estable para `content={<Custom />}`, así que
// definimos solo lo que usamos.

export interface TooltipPayloadItem {
  name: string
  value: number
  color?: string
  payload: Record<string, unknown>
}

export interface ChartTooltipProps {
  active?: boolean
  payload?: TooltipPayloadItem[]
  label?: string | number
}
