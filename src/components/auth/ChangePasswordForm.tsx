'use client'

import { useState } from 'react'
import { signOut } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface Props {
  /** true cuando el cambio es obligatorio (primer ingreso) — no pide la actual. */
  forced: boolean
}

export function ChangePasswordForm({ forced }: Props) {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repetir, setRepetir] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (nueva.length < 8) return setError('La contraseña nueva debe tener al menos 8 caracteres')
    if (nueva !== repetir) return setError('Las contraseñas no coinciden')

    setLoading(true)
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(forced ? { nueva } : { actual, nueva }),
    })
    setLoading(false)

    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return setError(body.error ?? 'No se pudo cambiar la contraseña')
    }
    setDone(true)
    // El JWT todavía trae mustChangePassword; cerramos sesión para que vuelva a entrar limpio.
    setTimeout(() => signOut({ redirectTo: '/login' }), 1200)
  }

  if (done) {
    return (
      <p className="text-sm text-center text-emerald-700">
        Contraseña actualizada. Volvé a ingresar con la nueva…
      </p>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!forced && (
        <div className="space-y-1.5">
          <Label htmlFor="actual">Contraseña actual</Label>
          <Input id="actual" type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} required />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="nueva">Contraseña nueva</Label>
        <Input id="nueva" type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} placeholder="Mínimo 8 caracteres" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="repetir">Repetir contraseña nueva</Label>
        <Input id="repetir" type="password" autoComplete="new-password" value={repetir} onChange={(e) => setRepetir(e.target.value)} required />
      </div>
      {error && <p className="text-sm text-destructive text-center">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? 'Guardando…' : 'Cambiar contraseña'}
      </Button>
    </form>
  )
}
