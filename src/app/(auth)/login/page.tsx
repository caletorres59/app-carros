'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { Car } from 'lucide-react'

type Modo = 'conductor' | 'mecanico' | 'admin'

const TABS: { value: Modo; label: string }[] = [
  { value: 'conductor', label: 'Conductor' },
  { value: 'mecanico', label: 'Mecánico' },
  { value: 'admin', label: 'Admin' },
]

const DEST: Record<Modo, string> = { conductor: '/portal', mecanico: '/taller', admin: '/' }

export default function LoginPage() {
  const router = useRouter()
  const [modo, setModo] = useState<Modo>('conductor')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [plate, setPlate] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const result =
      modo === 'conductor'
        ? await signIn('driver-plate', { plate, redirect: false })
        : modo === 'mecanico'
          ? await signIn('mechanic-code', { code, redirect: false })
          : await signIn('credentials', { email, password, redirect: false })

    setLoading(false)

    if (result?.error) {
      setError(
        modo === 'conductor'
          ? 'Esa placa no tiene un conductor activo'
          : modo === 'mecanico'
            ? 'Ese código no es válido'
            : 'Email o contraseña incorrectos',
      )
    } else {
      router.push(DEST[modo])
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center space-y-2">
          <div className="flex justify-center">
            <div className="bg-primary rounded-full p-3">
              <Car className="h-6 w-6 text-primary-foreground" />
            </div>
          </div>
          <CardTitle className="text-xl">FlotaManager</CardTitle>
          <p className="text-sm text-muted-foreground">Gestión de flota Uber — Pereira</p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-1 bg-muted rounded-lg p-1 mb-4">
            {TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => {
                  setModo(t.value)
                  setError('')
                }}
                className={cn(
                  'rounded-md py-1.5 text-sm font-medium transition-colors',
                  modo === t.value ? 'bg-background shadow-sm' : 'text-muted-foreground',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {modo === 'conductor' ? (
              <div className="space-y-1.5">
                <Label htmlFor="plate">Placa de tu carro</Label>
                <Input
                  id="plate"
                  autoCapitalize="characters"
                  autoComplete="off"
                  value={plate}
                  onChange={(e) => setPlate(e.target.value)}
                  placeholder="ABC-123"
                  className="text-center text-lg font-mono tracking-widest uppercase"
                  required
                />
              </div>
            ) : modo === 'mecanico' ? (
              <div className="space-y-1.5">
                <Label htmlFor="code">Código del taller</Label>
                <Input
                  id="code"
                  autoCapitalize="characters"
                  autoComplete="off"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="XXXXXX"
                  className="text-center text-lg font-mono tracking-widest uppercase"
                  required
                />
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Usuario</Label>
                  <Input
                    id="email"
                    type="text"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@email.com o admin"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Contraseña</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                </div>
              </>
            )}
            {error && <p className="text-sm text-destructive text-center">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Ingresando...' : 'Ingresar'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
