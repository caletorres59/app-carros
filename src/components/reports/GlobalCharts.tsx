'use client'

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts'
import { formatCurrency } from '@/lib/utils'
import type { ChartTooltipProps } from './chart-tooltip'

// ─── Vehicle Bar Chart ────────────────────────────────────────────────────────
interface VehicleBar {
  alias:   string
  income:  number
  expense: number
  balance: number
}

function BarTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-background border rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[180px]">
      <p className="font-semibold text-sm mb-2">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex justify-between gap-4">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-medium">{formatCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

export function VehicleBarChart({ data }: { data: VehicleBar[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap="25%">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="alias" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis
          tickFormatter={v => `$${(v / 1_000_000).toFixed(1)}M`}
          tick={{ fontSize: 10 }}
          axisLine={false} tickLine={false}
          width={48}
        />
        <Tooltip content={<BarTooltip />} cursor={{ fill: 'var(--muted)' }} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="income"  name="Ingresos" fill="#10b981" radius={[4,4,0,0]} maxBarSize={28} isAnimationActive={false} />
        <Bar dataKey="expense" name="Gastos"   fill="#f43f5e" radius={[4,4,0,0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}

// ─── Income Distribution Pie ──────────────────────────────────────────────────
const PIE_COLORS = ['#10b981','#3b82f6','#8b5cf6','#f59e0b','#f43f5e']

interface PieSlice { alias: string; value: number }

function PieTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  const pct = p.payload.pct
  return (
    <div className="bg-background border rounded-xl shadow-lg p-3 text-xs">
      <p className="font-semibold">{p.name}</p>
      <p className="text-muted-foreground">{formatCurrency(p.value)}</p>
      {typeof pct === 'number' && <p className="text-muted-foreground">{pct}% del total</p>}
    </div>
  )
}

export function IncomePieChart({ data }: { data: PieSlice[] }) {
  const total = data.reduce((s, d) => s + d.value, 0)
  const withPct = data.map(d => ({ ...d, pct: Math.round((d.value / total) * 100) }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie
          data={withPct}
          dataKey="value"
          nameKey="alias"
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={85}
          paddingAngle={3}
          isAnimationActive={false}
        >
          {withPct.map((_, i) => (
            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip content={<PieTooltip />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  )
}
