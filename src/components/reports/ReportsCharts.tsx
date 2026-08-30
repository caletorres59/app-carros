'use client'

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Cell,
} from 'recharts'
import { formatCurrency } from '@/lib/utils'
import type { ChartTooltipProps } from './chart-tooltip'

interface MonthBar {
  month: string   // "Ene", "Feb", ...
  income:  number
  expense: number
}

interface VehicleRow {
  plate:   string
  alias:   string
  income:  number
  expense: number
  balance: number
}

const COP = (v: number) => formatCurrency(v)

function TooltipContent({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-background border rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-[160px]">
      <p className="font-semibold text-sm mb-2">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex justify-between gap-4">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-medium">{COP(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

export function MonthlyBarChart({ data }: { data: MonthBar[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap="30%">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis
          tickFormatter={v => `$${(v / 1_000_000).toFixed(1)}M`}
          tick={{ fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          width={52}
        />
        <Tooltip content={<TooltipContent />} cursor={{ fill: 'var(--muted)' }} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="income"  name="Ingresos" fill="#10b981" radius={[4,4,0,0]} maxBarSize={32} isAnimationActive={false} />
        <Bar dataKey="expense" name="Gastos"   fill="#f43f5e" radius={[4,4,0,0]} maxBarSize={32} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function VehicleBreakdown({ rows }: { rows: VehicleRow[] }) {
  return (
    <div className="space-y-2">
      {rows.map(v => (
        <div key={v.plate} className="bg-background rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold">{v.plate}</span>
              <span className="text-xs text-muted-foreground">{v.alias}</span>
            </div>
            <span className={v.balance >= 0 ? 'text-emerald-700 font-semibold text-sm' : 'text-red-600 font-semibold text-sm'}>
              {v.balance >= 0 ? '+' : ''}{COP(v.balance)}
            </span>
          </div>
          <div className="flex gap-4 text-xs text-muted-foreground">
            <span className="text-emerald-700">↑ {COP(v.income)}</span>
            <span className="text-red-600">↓ {COP(v.expense)}</span>
          </div>
          {/* Barra proporcional */}
          {(v.income + v.expense) > 0 && (
            <div className="mt-2 h-1.5 rounded-full bg-red-100 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full"
                style={{ width: `${Math.min(100, (v.income / (v.income + v.expense)) * 100)}%` }}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export function ExpenseAlert({ avg, current }: { avg: number; current: number }) {
  if (avg === 0 || current === 0) return null
  const ratio = current / avg
  const diff  = current - avg

  if (ratio < 1.2) return null // Normal, no mostrar alerta

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
      <span className="text-amber-500 text-lg">⚠</span>
      <div className="text-sm">
        <p className="font-semibold text-amber-900">Gastos {Math.round((ratio - 1) * 100)}% por encima del promedio</p>
        <p className="text-amber-700 mt-0.5">
          Este mes: {COP(current)} · Promedio mensual: {COP(avg)} · Diferencia: +{COP(diff)}
        </p>
      </div>
    </div>
  )
}

export function MiniBarChart({ data }: { data: { name: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={120}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
        <YAxis hide />
        <Tooltip
          formatter={(v: unknown) => [COP(Number(v)), '']}
          cursor={{ fill: 'var(--muted)' }}
        />
        <Bar dataKey="value" radius={[4,4,0,0]} maxBarSize={28} isAnimationActive={false}>
          {data.map((_entry, i) => (
            <Cell key={i} fill={i % 2 === 0 ? '#10b981' : '#f43f5e'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
