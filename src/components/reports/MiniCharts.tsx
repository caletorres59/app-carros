'use client'

import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Cell,
} from 'recharts'
import { formatCurrency } from '@/lib/utils'
import type { ChartTooltipProps } from './chart-tooltip'

const COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#f43f5e', '#14b8a6', '#ec4899']

function fmt(v: number, money: boolean) {
  return money ? formatCurrency(v) : String(v)
}

function SimpleTooltip({ active, payload, label, money }: ChartTooltipProps & { money: boolean }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-background border rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[140px]">
      <p className="font-semibold text-sm mb-1">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex justify-between gap-4">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-medium">{fmt(p.value, money)}</span>
        </div>
      ))}
    </div>
  )
}

/** Barras verticales simples: [{ label, value }]. */
export function CategoryBars({
  data,
  money = false,
  height = 200,
}: {
  data: { label: string; value: number }[]
  money?: boolean
  height?: number
}) {
  if (data.length === 0) return <p className="text-sm text-muted-foreground py-6 text-center">Sin datos</p>
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap="25%">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} interval={0} />
        <YAxis
          tick={{ fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          width={money ? 48 : 28}
          tickFormatter={(v) => (money ? `$${(v / 1_000_000).toFixed(1)}M` : String(v))}
        />
        <Tooltip content={<SimpleTooltip money={money} />} cursor={{ fill: 'var(--muted)' }} />
        <Bar dataKey="value" name="Total" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false}>
          {data.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Línea de tendencia: [{ label, value }]. */
export function TrendLine({
  data,
  money = false,
  height = 200,
}: {
  data: { label: string; value: number }[]
  money?: boolean
  height?: number
}) {
  if (data.length === 0) return <p className="text-sm text-muted-foreground py-6 text-center">Sin datos</p>
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={money ? 48 : 28} />
        <Tooltip content={<SimpleTooltip money={money} />} />
        <Line type="monotone" dataKey="value" name="Total" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}

/** Barras apiladas por mes: data = [{ label, ...keys }], keys con color. */
export function StackedBars({
  data,
  keys,
  height = 220,
}: {
  data: Record<string, string | number>[]
  keys: { key: string; name: string; color: string }[]
  height?: number
}) {
  if (data.length === 0) return <p className="text-sm text-muted-foreground py-6 text-center">Sin datos</p>
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={28} />
        <Tooltip content={<SimpleTooltip money={false} />} cursor={{ fill: 'var(--muted)' }} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
        {keys.map((k) => (
          <Bar key={k.key} dataKey={k.key} name={k.name} stackId="a" fill={k.color} maxBarSize={36} isAnimationActive={false} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
