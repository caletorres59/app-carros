import { auth, signOut } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Wrench, LogOut } from 'lucide-react'
import { TallerNav } from '@/components/taller/TallerNav'
import { countUnread } from '@/lib/services/notifications'

export default async function TallerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect('/login')
  if (session.user.role !== 'MECANICO') redirect('/')

  const unread = await countUnread(session.user.id)

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <header className="flex items-center justify-between px-4 py-3 border-b bg-background sticky top-0 z-10">
        <Link href="/taller" className="flex items-center gap-2">
          <div className="bg-primary rounded-lg p-1.5">
            <Wrench className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-semibold text-sm">FlotaManager · Taller</span>
        </Link>
        <form
          action={async () => {
            'use server'
            await signOut({ redirectTo: '/login' })
          }}
        >
          <button className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <LogOut className="h-4 w-4" /> Salir
          </button>
        </form>
      </header>
      <TallerNav unread={unread} />
      <main className="flex-1 w-full max-w-md mx-auto px-4 py-6">{children}</main>
    </div>
  )
}
