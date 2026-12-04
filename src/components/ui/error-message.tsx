import { AlertTriangle } from 'lucide-react'

interface Props {
  message: string
  className?: string
}

/** Mensaje de error para las páginas cuando un servicio devuelve `error`. */
export function ErrorMessage({ message, className }: Props) {
  return (
    <div
      className={`flex items-start gap-2 rounded-xl bg-red-50 text-red-800 text-sm px-4 py-3 ${className ?? ''}`}
      role="alert"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  )
}
