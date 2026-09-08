import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { Sidebar } from '@/components/layout/Sidebar'
import { countOpenNovedades } from '@/lib/services/novedades'
import { countUnread } from '@/lib/services/notifications'
import { getTodayPending } from '@/lib/services/worked-days'
import { countPendingApprovals } from '@/lib/services/approvals'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  if (!session) redirect('/login')

  const isOwner = session.user?.role === 'OWNER'
  const [openNovedades, unreadNotifs, diasPendientes, aprobaciones] = await Promise.all([
    countOpenNovedades(),
    session.user?.id ? countUnread(session.user.id) : Promise.resolve(0),
    getTodayPending(),
    isOwner ? countPendingApprovals() : Promise.resolve(0),
  ])

  return (
    <div className="flex min-h-screen bg-muted/30">
      <Sidebar
        userName={session.user?.name ?? ''}
        userRole={session.user?.role ?? 'ADMIN'}
        badges={{
          '/novedades': openNovedades,
          '/notificaciones': unreadNotifs,
          '/worked-days': diasPendientes,
          '/aprobaciones': aprobaciones,
        }}
      />
      <main className="flex-1 overflow-x-hidden">{children}</main>
    </div>
  )
}
