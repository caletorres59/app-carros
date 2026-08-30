import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { KeyRound } from 'lucide-react'
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm'

export default async function ChangePasswordPage() {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const forced = session.user.mustChangePassword === true

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center space-y-2">
          <div className="flex justify-center">
            <div className="bg-primary rounded-full p-3">
              <KeyRound className="h-6 w-6 text-primary-foreground" />
            </div>
          </div>
          <CardTitle className="text-xl">
            {forced ? 'Cambiá tu contraseña' : 'Cambiar contraseña'}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {forced
              ? 'Es tu primer ingreso. Elegí una contraseña propia para continuar.'
              : 'Elegí una contraseña nueva.'}
          </p>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm forced={forced} />
        </CardContent>
      </Card>
    </div>
  )
}
