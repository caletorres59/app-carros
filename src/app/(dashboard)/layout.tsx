import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { Sidebar } from '@/components/layout/Sidebar'
import { countOpenNovedades } from '@/lib/services/novedades'
import { countUnread } from '@/lib/services/notifications'
import { getTodayPending } from '@/lib/services/worked-days'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  if (!session) redirect('/login')

  const [openNovedades, unreadNotifs, diasPendientes] = await Promise.all([
    countOpenNovedades(),
    session.user?.id ? countUnread(session.user.id) : Promise.resolve(0),
    getTodayPending(),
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
        }}
      />
      <main className="flex-1 overflow-x-hidden">{children}</main>
    </div>
  )
}
