// Etiquetas en español para los enums del schema. Fuente única para la UI:
// las páginas y componentes usan estos mapas, no cadenas sueltas.

import type {
  Role,
  VehicleStatus,
  DriverStatus,
  TxKind,
  ChargeStatus,
  WorkedStatus,
  NovedadCategory,
  NovedadStatus,
  ContractStatus,
  DocKind,
  VehicleDocKind,
} from '@prisma/client'

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: 'Dueño',
  ADMIN: 'Administradora',
  DRIVER: 'Conductor',
  MECANICO: 'Mecánico',
}

export const VEHICLE_STATUS_LABEL: Record<VehicleStatus, string> = {
  ACTIVE: 'Activo',
  WORKSHOP: 'En taller',
  INACTIVE: 'Inactivo',
  SOLD: 'Vendido',
}

export const DRIVER_STATUS_LABEL: Record<DriverStatus, string> = {
  ACTIVE: 'Activo',
  INACTIVE: 'Inactivo',
}

export const TX_KIND_LABEL: Record<TxKind, string> = {
  PAYMENT: 'Pago',
  EXPENSE: 'Gasto',
  MAINTENANCE: 'Mantenimiento',
  ADJUSTMENT: 'Ajuste',
}

export const CHARGE_STATUS_LABEL: Record<ChargeStatus, string> = {
  PENDING: 'Pendiente',
  PARTIAL: 'Abono parcial',
  PAID: 'Pagada',
  WAIVED: 'Condonada',
}

export const WORKED_STATUS_LABEL: Record<WorkedStatus, string> = {
  WORKED: 'Trabajó',
  NOT_WORKED: 'No trabajó',
  WORKSHOP: 'En taller',
  HOLIDAY: 'Festivo',
}

export const NOVEDAD_CATEGORY_LABEL: Record<NovedadCategory, string> = {
  ACCIDENTE: 'Accidente',
  MECANICO: 'Falla mecánica',
  MULTA: 'Multa / comparendo',
  DOCUMENTO: 'Documento',
  COMBUSTIBLE: 'Combustible',
  ROBO_VANDALISMO: 'Robo / vandalismo',
  OTRO: 'Otro',
}

export const NOVEDAD_STATUS_LABEL: Record<NovedadStatus, string> = {
  ABIERTA: 'Abierta',
  EN_REVISION: 'En revisión',
  AGENDADA: 'Agendada',
  RESUELTA: 'Resuelta',
}

export const CONTRACT_STATUS_LABEL: Record<ContractStatus, string> = {
  DRAFT: 'Borrador',
  ACTIVE: 'Activo',
  ENDED: 'Finalizado',
  TERMINATED: 'Terminado',
}

export const DOC_KIND_LABEL: Record<DocKind, string> = {
  DRIVER_CONTRACT: 'Contrato de conductor',
  DRIVER_ID: 'Documento de identidad',
  DRIVER_LICENSE: 'Licencia de conducción',
  PAYMENT_RECEIPT: 'Comprobante de pago',
  VENDOR_INVOICE: 'Factura',
  SOAT: 'SOAT',
  TECNO: 'Tecnomecánica',
  PROPERTY_CARD: 'Tarjeta de propiedad',
  INSURANCE_POLICY: 'Póliza de seguro',
  DIAGNOSTIC_PHOTO: 'Foto de diagnóstico',
  NOVEDAD_PHOTO: 'Foto de novedad',
  OTHER: 'Otro',
}

export const VEHICLE_DOC_KIND_LABEL: Record<VehicleDocKind, string> = {
  SOAT: 'SOAT',
  TECNO: 'Tecnomecánica',
  PROPERTY_CARD: 'Tarjeta de propiedad',
  INSURANCE_POLICY: 'Póliza de seguro',
  OTHER: 'Otro',
}

export const ESTADO_VENCIMIENTO_LABEL: Record<
  'VIGENTE' | 'POR_VENCER' | 'VENCIDO' | 'SIN_DATO',
  string
> = {
  VIGENTE: 'Vigente',
  POR_VENCER: 'Por vencer',
  VENCIDO: 'Vencido',
  SIN_DATO: 'Sin registro',
}

export const WEEKDAY_LABEL: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
}
