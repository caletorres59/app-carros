import { requireCan } from '@/lib/auth/policy'
import { listInbox } from '@/lib/services/novedades'
import { NOVEDAD_CATEGORY_LABEL, NOVEDAD_STATUS_LABEL } from '@/domain/labels'
import { formatDate } from '@/lib/utils'
import { ImageIcon } from 'lucide-react'
import Link from 'next/link'
import type { NovedadStatus } from '@prisma/client'

const STATUS_STYLE: Record<string, string> = {
  ABIERTA: 'bg-amber-100 text-amber-800',
  EN_REVISION: 'bg-blue-100 text-blue-800',
  RESUELTA: 'bg-emerald-100 text-emerald-800',
}

const FILTERS: { label: string; value?: NovedadStatus }[] = [
  { label: 'Todas' },
  { label: 'Abiertas', value: 'ABIERTA' },
  { label: 'En revisión', value: 'EN_REVISION' },
  { label: 'Resueltas', value: 'RESUELTA' },
]

interface Props {
  searchParams: Promise<{ status?: string }>
}

export default async function NovedadesInboxPage({ searchParams }: Props) {
  await requireCan('novedades:read')
  const { status } = await searchParams
  const activeFilter = FILTERS.find((f) => f.value === status) ?? FILTERS[0]
  const novedades = await listInbox({ status: activeFilter.value })
  const abiertas = novedades.filter((n) => n.status === 'ABIERTA').length

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Novedades</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Reportes de los conductores{activeFilter.value ? '' : ` · ${abiertas} abierta${abiertas === 1 ? '' : 's'}`}
        </p>
      </div>

      <div className="flex gap-1.5 flex-wrap">
        {FILTERS.map((f) => (
          <Link
            key={f.label}
            href={f.value ? `/novedades?status=${f.value}` : '/novedades'}
            className={`text-xs font-medium rounded-full px-3 py-1.5 ${
              activeFilter.label === f.label ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {novedades.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-10">Sin novedades</p>
      ) : (
        <div className="space-y-2">
          {novedades.map((n) => (
            <Link key={n.id} href={`/novedades/${n.id}`} className="block bg-background rounded-xl p-3.5 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">
                  {NOVEDAD_CATEGORY_LABEL[n.category]}
                  <span className="text-muted-foreground font-normal"> · {n.vehicle.plate}</span>
                </span>
                <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${STATUS_STYLE[n.status]}`}>
                  {NOVEDAD_STATUS_LABEL[n.status]}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{n.description}</p>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                {n.reportedBy.name} · {formatDate(n.occurredAt)}
                {n._count.photos > 0 && (
                  <span className="inline-flex items-center gap-0.5">
                    <ImageIcon className="h-3 w-3" /> {n._count.photos}
                  </span>
                )}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
