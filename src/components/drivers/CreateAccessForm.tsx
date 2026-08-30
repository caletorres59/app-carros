'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface Props {
  driverId: string
  suggestedEmail: string
}

function randomPassword() {
  return 'flota-' + Math.random().toString(36).slice(2, 8)
}

export function CreateAccessForm({ driverId, suggestedEmail }: Props) {
  const router = useRouter()
  const [email, setEmail] = useState(suggestedEmail)
  const [tempPassword, setTempPassword] = useState(randomPassword())
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [created, setCreated] = useState<{ email: string; tempPassword: string } | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const res = await fetch(`/api/drivers/${driverId}/access`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, tempPassword }),
    })
    setLoading(false)
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return setError(body.error ?? 'No se pudo crear el acceso')
    }
    setCreated({ email, tempPassword })
    router.refresh()
  }

  if (created) {
    return (
      <div className="bg-emerald-50 rounded-xl p-4 text-sm space-y-1">
        <p className="font-medium text-emerald-900">Acceso creado</p>
        <p className="text-emerald-800">
          Email: <span className="font-mono">{created.email}</span>
        </p>
        <p className="text-emerald-800">
          Contraseña temporal: <span className="font-mono font-semibold">{created.tempPassword}</span>
        </p>
        <p className="text-xs text-emerald-700 pt-1">
          Pásale estos datos al conductor. Al entrar por primera vez la app le pide cambiar la contraseña.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email de acceso</Label>
        <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="temp">Contraseña temporal</Label>
        <Input id="temp" value={tempPassword} onChange={(e) => setTempPassword(e.target.value)} required />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={loading} size="sm">
        {loading ? 'Creando…' : 'Crear acceso'}
      </Button>
    </form>
  )
}
