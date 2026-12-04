// Tipos del dominio. Los tipos de entidad vienen de @prisma/client;
// aquí solo constantes y helpers de presentación.

export type { Role, VehicleStatus, DriverStatus, TxKind } from '@prisma/client'

// Conceptos de transacción para el formulario (kind del schema).
export const TX_KINDS = ['PAYMENT', 'EXPENSE', 'MAINTENANCE'] as const

export const TRANSACTION_CATEGORIES: Record<string, string[]> = {
  PAYMENT: ['Cuota semanal', 'Cuota quincenal', 'Abono', 'Depósito', 'Otro'],
  EXPENSE: ['Seguro todo riesgo', 'SOAT', 'Parqueadero', 'Combustible', 'Impuesto', 'Otro'],
  MAINTENANCE: [
    'Cambio de aceite',
    'Llantas',
    'Frenos',
    'Suspensión',
    'Distribución',
    'Eléctrico',
    'Tecnomecánica',
    'Lavado / parqueadero',
    'Otro',
  ],
}
