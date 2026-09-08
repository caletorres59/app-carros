'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { RefreshCw, Check, Copy } from 'lucide-react'

interface Props {
  code: string | null
  lastLoginAt: string | null
}

export function AccessCodeCard({ code: initialCode, lastLoginAt }: Props) {
  const [code, setCode] = useState(initialCode)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  async function regenerar() {
    setError('')
    setLoading(true)
    const res = await fetch('/api/mecanico/codigo', { method: 'POST' })
    setLoading(false)
    if (!res.ok) {
      const b = await res.json().catch(() => ({}))
      return setError(b.error ?? 'No se pudo generar')
    }
    const b = await res.json()
    setCode(b.code)
  }

  function copiar() {
    if (!code) return
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <div className="bg-background rounded-xl p-5 shadow-sm space-y-4">
      <div>
        <p className="text-xs text-muted-foreground uppercase tracking-wide">Código actual</p>
        {code ? (
          <button
            onClick={copiar}
            className="mt-1 inline-flex items-center gap-2 font-mono text-3xl font-bold tracking-[0.3em] hover:opacity-70"
            title="Copiar"
          >
            {code}
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4 text-muted-foreground" />}
          </button>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">Todavía no hay código. Generá uno.</p>
        )}
      </div>

      {lastLoginAt && (
        <p className="text-xs text-muted-foreground">Último ingreso del mecánico: {lastLoginAt}</p>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button onClick={regenerar} disabled={loading} variant="outline" size="sm" className="gap-1.5">
        <RefreshCw className="h-4 w-4" /> {loading ? '…' : 'Generar código nuevo'}
      </Button>
    </div>
  )
}
