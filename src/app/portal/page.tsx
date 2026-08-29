import { auth, signOut } from '@/lib/auth'
import { db } from '@/lib/db'
import { Car, LogOut, Bell } from 'lucide-react'

// Placeholder del portal del conductor. El módulo de Novedades completo llega en P3.
export default async function PortalPage() {
  const session = await auth()
  const firstName = session?.user?.name?.split(' ').slice(-1)[0] ?? ''

  const driverId = session?.user?.driverId
  const vehicle = driverId
    ? await db.vehicle.findFirst({
        where: { assignments: { some: { driverId, isCurrent: true } } },
        select: { plate: true, alias: true },
      })
    : null

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <header className="flex items-center justify-between px-4 py-3 border-b bg-background">
        <div className="flex items-center gap-2">
          <div className="bg-primary rounded-lg p-1.5">
            <Car className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-semibold text-sm">FlotaManager</span>
        </div>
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

      <main className="flex-1 p-6 max-w-md mx-auto w-full">
        <div className="mt-6">
          <h1 className="text-xl font-semibold">Hola {firstName}</h1>
          {vehicle && (
            <p className="text-sm text-muted-foreground mt-1">
              Tu vehículo: <span className="font-mono font-semibold">{vehicle.plate}</span> · {vehicle.alias}
            </p>
          )}
        </div>

        <div className="mt-8 bg-background rounded-xl p-6 shadow-sm text-center">
          <Bell className="h-10 w-10 mx-auto mb-3 text-primary/40" />
          <p className="font-medium">Reportar novedades</p>
          <p className="text-sm text-muted-foreground mt-1">
            Aquí vas a poder reportar novedades de tu carro con foto y descripción.
          </p>
          <p className="text-xs text-muted-foreground mt-4">Disponible próximamente.</p>
        </div>
      </main>
    </div>
  )
}
