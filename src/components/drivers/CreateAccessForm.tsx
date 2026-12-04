'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'

interface Props {
  driverId: string
  plate: string | null
}

export function CreateAccessForm({ driverId, plate }: Props) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [created, setCreated] = useState(false)

  async function handleClick() {
    setError('')
    setLoading(true)
    const res = await fetch(`/api/drivers/${driverId}/access`, { method: 'POST' })
    setLoading(false)
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return setError(body.error ?? 'No se pudo crear el acceso')
    }
    setCreated(true)
    router.refresh()
  }

  if (created) {
    return (
      <div className="bg-emerald-50 rounded-xl p-4 text-sm space-y-1">
        <p className="font-medium text-emerald-900">Acceso creado</p>
        <p className="text-emerald-800">
          El conductor entra con la placa de su carro{plate ? <span className="font-mono font-semibold"> ({plate})</span> : ''}, sin
          usuario ni contraseña.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        {plate ? (
          <>
            Va a entrar con la placa <span className="font-mono font-semibold">{plate}</span>, sin contraseña.
          </>
        ) : (
          'Todavía no tiene carro asignado — asignale uno para que pueda entrar con la placa.'
        )}
      </p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button onClick={handleClick} disabled={loading} size="sm">
        {loading ? 'Creando…' : 'Crear acceso'}
      </Button>
    </div>
  )
}
