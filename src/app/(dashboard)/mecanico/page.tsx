import { requireCan } from '@/lib/auth/policy'
import { getMecanicoAccess } from '@/lib/services/taller'
import { formatDate } from '@/lib/utils'
import { AccessCodeCard } from '@/components/mecanico/AccessCodeCard'

export default async function MecanicoPage() {
  await requireCan('mecanico:manage')
  const mecanico = await getMecanicoAccess()

  return (
    <div className="p-4 md:p-8 max-w-lg mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Acceso del mecánico</h1>
        <p className="text-sm text-muted-foreground mt-1">
          El mecánico entra a su portal (novedades + hojas de vida + registrar trabajos) con
          este código, sin usuario ni contraseña. Si cambiás de taller, generá uno nuevo y el
          anterior deja de servir.
        </p>
      </div>

      {mecanico ? (
        <AccessCodeCard
          code={mecanico.accessCode}
          lastLoginAt={mecanico.lastLoginAt ? formatDate(mecanico.lastLoginAt) : null}
        />
      ) : (
        <p className="text-sm text-destructive">
          No existe el usuario mecánico. Corré <code>npm run seed</code>.
        </p>
      )}
    </div>
  )
}
