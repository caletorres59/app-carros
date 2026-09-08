# SPEC — FlotaManager

**Versión 4 — Agosto 2026**
App web para gestión de una flota de vehículos de plataformas de movilidad (Uber) en Pereira, Colombia.

> Historial de specs:
> v1 (Electron desktop) → v2 (web + Postgres) → v3 (datos reales + 2 fases de datos) →
> **v4 (3 roles operativos reales, portal de conductor = solo novedades, tiempo real, importación desde Excel + WhatsApp + documentos).**
> Los specs v1–v3 quedan archivados en `HdvCarros/` como referencia histórica. **Este documento es la fuente de verdad.**

---

## 0. Estado actual del proyecto (punto de partida)

Ya construido y funcionando (`npm run build` verde):

- Next.js 16 (App Router / RSC) + TypeScript + shadcn/ui + Tailwind v4
- Prisma 7 sobre **SQLite local** (adapter `better-sqlite3`) — *provisional, se reemplaza en P1*
- NextAuth v5 (beta) con **2 usuarios hardcodeados** en variables de entorno (OWNER, ADMIN)
- Módulos operativos: Dashboard, Vehículos (lista/detalle/editar), Transacciones (lista/crear), Reportes (mensual + global)
- **201 transacciones** importadas + 5 vehículos. El financiero **reconcilia al peso: $43.555.700** contra `Carros.xlsx`
- Importador histórico hardcodeado en `prisma/import-historical.ts`

Deuda técnica conocida (se salda en P0/P2):

- Todo el trabajo está **sin commitear** y sobre `main`
- `prisma/*.db`, `HdvCarros/` y un `.zip` **no están en `.gitignore`**
- 4 errores de ESLint (`Sidebar.tsx`: componentes definidos en render)
- Riesgo de **off-by-one de fecha** en producción (se guarda medianoche local, se formatea con TZ Bogotá)
- Colores de gráficas rotos (`hsl(var(--x))` sobre variables que son `oklch(...)`)
- Lógica de negocio dentro de las páginas (viola `CLAUDE.md`)
- El modelo `User` fue eliminado del schema; auth no tiene tabla de usuarios
- Enlace "Días trabajados" en el sidebar → 404 (módulo no existe)

**Conclusión de arquitectura:** no se reinicia el código. Se reinicia la **capa de datos** (schema + migración + importadores) aprovechando que no hay nada en producción ni usuarios reales. Los datos se conservan al 100%.

---

## 1. Contexto del negocio

- **Ubicación:** Pereira, Risaralda, Colombia. Moneda: peso colombiano (COP), sin decimales.
- **Dueño:** Carlos Andrés Torres Terreros — acceso total, usa Mac.
- **Administradora:** Sara Yepes Zapata — registra la operación, trabaja remota, usa Mac y celular.
- **Conductores:** ~4–5 activos. Pagan la cuota **semanal** vía **Nequi → Bancolombia** (cuenta de Sara).
- La cuota semanal **se ajusta hacia abajo con frecuencia**: días no trabajados, días en taller, festivos (Semana Santa, Viernes Santo). Esto es la norma, no la excepción, y el modelo de datos debe soportarlo de forma nativa.
- **Una factura de taller = varias líneas** en el registro (ej: kit de distribución $478.000 → correa + retenes + rótula + bomba de agua, más mano de obra que no está en esa factura).
- Documentos hoy: `Carros.xlsx` en Drive + carpetas por carro/mes con ~38 imágenes (comprobantes Nequi + facturas electrónicas + fotos de diagnóstico) + historial en chats de **WhatsApp** (pendiente de entregar).

### Vehículos (5)

| Placa | Alias | Marca / Modelo | Año | Color | KM aprox. |
|---|---|---|---|---|---|
| BCP-242 | VINOTINTO | Renault Symbol | 2004 | Vinotinto | 217.463 |
| BOV-856 | AZUL | Renault Symbol | 2018 | Azul | — |
| BYK-745 | PROFE | Renault Symbol | 2004 | Gris | 133.393 |
| CVD-343 | RAUL / AVEO | Chevrolet Aveo | — | Gris/Rojo | 197.530 |
| BPN-190 | POLO | Volkswagen Polo | — | Blanco | — |

### Conductores y cuotas — **POR CONFIRMAR** (datos de sept 2025, seguramente cambiaron)

| Placa | Conductor | Día de pago | Cuota total | Fee admin | Neto dueño |
|---|---|---|---|---|---|
| BYK-745 | Ruben Hernandez (¿hoy "PROFE"?) | jueves | 310.000 | 55.000 | 255.000 |
| BCP-242 | Brehiner | lunes | 300.000 | 0 | 300.000 |
| BOV-856 | Fabian Rico | jueves | 330.000 | 60.000 | 270.000 |
| CVD-343 | Jeffer Martinez | domingo | 270.000 | — | 270.000 |
| BPN-190 | (sin dato) | viernes | ? | ? | ? |

---

## 2. Roles y permisos

Tres roles. La autorización se centraliza en `lib/auth/policy.ts` (`assertCan(user, accion, recurso)`); **prohibido** dispersar chequeos de rol en páginas o componentes.

### 2.1 OWNER (Carlos)

Acceso total de lectura y escritura. Además, exclusivo:

- **Dashboard en tiempo real:** pagos entrantes y novedades a medida que ocurren
- Todos los reportes (financieros, cartera, operación, mantenimiento, novedades, conductores)
- Gestión de usuarios (crear/desactivar cuentas de admin y conductores)
- Configuración: cuotas, fees, alertas, umbrales
- **Borrado definitivo** (hard delete) y restauración de registros con soft-delete
- Ver el registro de auditoría
- **Hoja de vida del vehículo** (§6.16): historial completo de taller + novedades por carro, con buscador
- **Aprobar descuentos a la cuota** (§6.18): todo gasto/repuesto que la ADMIN marca
  "descontar de la cuota" queda pendiente hasta que el OWNER lo aprueba o rechaza
- **Acceso del mecánico** (§6.19): genera y regenera el código con el que entra el mecánico

### 2.2 ADMIN (Sara)

Opera el día a día. Puede:

- Registrar **pagos** de conductores (monto, fecha, semana que cubre, comprobante Nequi)
- Registrar **gastos** y **mantenimientos** (con factura adjunta). Todo repuesto /
  reparación se registra como **Mantenimiento** → entra a la hoja de vida (§6.16).
- Registrar **ajustes** a la cuota de una semana (descuento por día no trabajado, festivo, taller)
- Pedir que un gasto/repuesto **se descuente de la cuota** de esa semana → la solicitud
  queda **pendiente de aprobación** del OWNER (§6.18); no afecta la cartera hasta que él aprueba
- Marcar **días trabajados / no trabajados / en taller**
- Gestionar **vehículos, conductores, asignaciones y contratos**
- Subir y clasificar **documentos**
- Atender **novedades** reportadas por conductores (cambiar estado, dejar nota de resolución)
- Ver reportes de operación y cartera

**No puede:** gestionar usuarios, borrado definitivo, ver auditoría, cambiar configuración global. Los borrados de Admin son siempre **soft-delete**.

### 2.3 DRIVER (conductor)

**Vista mínima. Solo novedades.**

- **Reportar novedad:** una o más fotos + descripción + categoría + (opcional) ubicación y fecha del hecho
- **Ver el historial de sus propias novedades** y su estado (Abierta / En revisión / Resuelta)
- Ver los datos de contacto de su vehículo asignado (placa, alias) — solo para referencia
- **Ver su cuota semanal** (`/portal/cuota`, §6.17): el semáforo con la semana actual, el
  día de pago, cuánto debe **su carro** (bruto) y el historial semana por semana con los
  descuentos aplicados. No ve nada de los otros carros ni del negocio.

**No puede:** ver pagos de otros, finanzas del negocio, otros conductores, otros vehículos,
reportes, ni la cartera global. Solo ve la cuota de su propia asignación.

### 2.4 MECANICO (mecánico externo)

**Portal del taller (`/taller`), separado del resto de la app.** Entra con un **código
simple** (sin usuario ni clave), que el OWNER genera y regenera desde `/mecanico`.
Un solo usuario MECANICO. Ver §6.19.

- **Ve todas las novedades** de la flota y recibe aviso de cada una que reporta un conductor.
- Sobre una novedad: escribe el **diagnóstico** ("cómo la va a atacar") y **agenda la cita
  en el taller** (fecha + nota). Al agendar, se avisa al **conductor del carro y al OWNER**.
- **Registra los trabajos** que hace: descripción, fecha, categoría, kilometraje, **costo**,
  taller, próximo servicio, **factura y fotos**. Entra **directo** al libro y a la hoja de vida.
- **Consulta la hoja de vida de todos los carros** (`/taller/carros`).

**No puede:** ver pagos, cuotas, cartera, finanzas, conductores, contratos, reportes, ni
gestión de usuarios. No aprueba nada. No toca cuotas.

### 2.5 Matriz resumida

| Acción | OWNER | ADMIN | DRIVER | MECANICO |
|---|---|---|---|---|
| Reportar novedad | ✔ | ✔ | ✔ (su vehículo) | ✖ |
| Ver/gestionar novedades (todas) | ✔ | ✔ | ✖ (solo suyas) | ✔ |
| Diagnóstico + cita en el taller (§6.19) | ✔ | ✔ | ✖ | ✔ |
| Registrar pago / gasto | ✔ | ✔ | ✖ | ✖ |
| Registrar trabajo de taller (§6.19) | ✔ | ✔ | ✖ | ✔ (directo) |
| Ajustar / aprobar cuota (§6.17, §6.18) | ✔ | parcial | ✖ | ✖ |
| Ver semáforo de su propia cuota (§6.17) | ✔ | ✔ | ✔ (su carro) | ✖ |
| Hoja de vida del vehículo (§6.16 / §6.19) | ✔ | ✖ | ✖ | ✔ (todos) |
| Acceso del mecánico (`/mecanico`) | ✔ | ✖ | ✖ | ✖ |
| Días trabajados · Vehículos · Contratos · Documentos | ✔ | ✔ | ✖ | ✖ |
| Dashboard tiempo real · Reportes | ✔ | parcial | ✖ | ✖ |
| Gestión de usuarios · Configuración · auditoría · hard-delete | ✔ | ✖ | ✖ | ✖ |

---

## 3. Arquitectura técnica

### 3.1 Stack

| Capa | Tecnología | Nota |
|---|---|---|
| Framework | Next.js 16 (App Router, RSC) | se mantiene |
| Lenguaje | TypeScript estricto | sin `any` |
| Base de datos | **PostgreSQL** (Supabase, free tier) | reemplaza SQLite en P1. Prisma 7 sin `url` en el schema: adapter `@prisma/adapter-pg` en runtime, `DIRECT_URL` para migraciones |
| ORM | Prisma 7 | se elimina el adapter `better-sqlite3` |
| Auth | NextAuth v5 + `CredentialsProvider` + `bcryptjs` | tabla `User` real, 3 roles en el JWT. Config partida: `auth.config.ts` (Edge, middleware) + `auth.ts` (Node, provider con BD) |
| Validación | **Zod** en todos los bordes de API; schemas compartidos con formularios |
| Almacenamiento de archivos | **Supabase Storage** (bucket privado `flota`, S3-compatible) | abstracción `lib/storage/` con driver `supabase` y driver `local` para desarrollo |
| UI | shadcn/ui + Tailwind v4 | se mantiene. Colores de gráficas: `var(--token)` directo (las CSS vars son `oklch`, no `H S L`) |
| Gráficas | Recharts | |
| Tablas | TanStack Table | |
| Tiempo real | **Supabase Realtime** (websockets sobre cambios de Postgres) | fallback: auto-revalidación 15–20s |
| Email | Resend | alertas y notificaciones (fase 7) |
| Notificaciones | **WhatsApp** (API Business) | canal principal de avisos al owner |
| Deploy | Vercel (app) + Supabase (DB + Storage + Realtime) | alternativa: todo en Railway/VPS |

**Enums:** valores en inglés (convención de código, ej. `TxKind.PAYMENT`); las etiquetas en español para la UI viven en `src/domain/labels.ts`.

### 3.2 Capas (hace cumplir `CLAUDE.md`)

```
app/(rutas)/        RSC: piden datos a lib/services, pasan props. CERO lógica de negocio.
app/api/            Route handlers finos: auth → Zod.parse → lib/services → respuesta tipada.
lib/
  db.ts             Prisma client singleton (Postgres)
  auth.ts           configuración NextAuth
  auth/policy.ts    assertCan(user, accion, recurso) — TODA la autorización vive aquí
  storage/          put / get / getSignedUrl — driver R2 y driver local, intercambiables
  services/         lógica de negocio, una por agregado:
                      vehicles.ts  drivers.ts  assignments.ts  transactions.ts
                      payments.ts  weekly-charges.ts  worked-days.ts
                      contracts.ts  documents.ts  novedades.ts  reports.ts
                      notifications.ts  audit.ts
  validators/       schemas Zod (fuente única, la usan API y formularios)
  importers/        excel.ts  whatsapp.ts  documents.ts  (usados por scripts de prisma/)
domain/             tipos puros, enums, money.ts (Int COP), date.ts (TZ America/Bogota), errors.ts
components/         solo UI: reciben props, renderizan. 'use client' solo si hay estado/eventos.
```

Reglas:

- Toda función de `lib/services/*` devuelve `Result<T> = { data: T; error: null } | { data: null; error: string }` **o** lanza `AppError` tipado, capturado por un handler compartido. Nunca una excepción sin controlar.
- Las páginas (`page.tsx`) no arman queries Prisma ni hacen cálculos: llaman a `lib/services` y pasan props.
- Fechas de calendario → `@db.Date` en Prisma + helpers de `domain/date.ts` con `America/Bogota`. Timestamps reales → `DateTime`.
- Dinero → siempre `Int` (pesos). Helpers en `domain/money.ts`. Nunca `float`.
- Cada mutación relevante escribe un `AuditLog`.
- Borrado → `deletedAt` (soft). Hard-delete solo OWNER, y pasa por `audit`.

### 3.3 Estructura de carpetas objetivo

```
flotamanager/
├── prisma/
│   ├── schema.prisma            # Postgres, una sola migración inicial tras el reset
│   ├── migrations/
│   ├── seed.ts                  # vehículos, usuarios, asignaciones vigentes
│   ├── import-excel.ts          # Carros.xlsx  → transacciones + mantenimientos
│   ├── import-whatsapp.ts       # exports de WhatsApp → pagos, novedades, gastos
│   └── import-documents.ts      # HdvCarros/**/*.jpeg → Document + links
├── src/
│   ├── app/
│   │   ├── (auth)/login/
│   │   ├── (owner-admin)/                 # layout para OWNER + ADMIN
│   │   │   ├── page.tsx                   # Dashboard
│   │   │   ├── pagos/                     # registrar y listar pagos
│   │   │   ├── gastos/                    # gastos y mantenimientos
│   │   │   ├── vehiculos/[plate]/
│   │   │   ├── conductores/[id]/
│   │   │   ├── contratos/
│   │   │   ├── documentos/
│   │   │   ├── dias-trabajados/
│   │   │   ├── novedades/[id]/
│   │   │   └── reportes/
│   │   ├── (driver)/                      # layout mínimo para DRIVER
│   │   │   ├── page.tsx                   # "Reportar novedad" + mis novedades
│   │   │   └── novedades/[id]/
│   │   └── api/
│   │       ├── auth/[...nextauth]/
│   │       ├── pagos/            gastos/            novedades/
│   │       ├── vehiculos/        conductores/       asignaciones/
│   │       ├── contratos/        documentos/        dias-trabajados/
│   │       ├── cargos-semanales/ reportes/          notificaciones/
│   │       ├── feed/            # SSE o endpoint de polling para el dashboard
│   │       └── runt/           # fase futura
│   ├── components/{ui,layout,dashboard,pagos,gastos,vehiculos,conductores,novedades,reportes}/
│   ├── lib/            (ver 3.2)
│   ├── domain/
│   └── types/
├── SPEC.md
├── CLAUDE.md
└── package.json
```

---

## 4. Modelo de datos (PostgreSQL + Prisma)

Diccionario completo. `Int` = pesos COP. `@db.Date` = fecha de calendario.

### 4.1 Enums

```
Role              OWNER | ADMIN | DRIVER
VehicleStatus     ACTIVE | WORKSHOP | INACTIVE | SOLD
DriverStatus      ACTIVE | INACTIVE
TxKind            PAYMENT | EXPENSE | MAINTENANCE | ADJUSTMENT
TxDirection       IN | OUT
ChargeStatus      PENDING | PARTIAL | PAID | WAIVED
WorkedStatus      WORKED | NOT_WORKED | WORKSHOP | HOLIDAY
NovedadCategory   ACCIDENTE | MECANICO | MULTA | DOCUMENTO | COMBUSTIBLE | ROBO_VANDALISMO | OTRO
NovedadStatus     ABIERTA | EN_REVISION | RESUELTA
ContractStatus    DRAFT | ACTIVE | ENDED | TERMINATED
DocKind           DRIVER_CONTRACT | DRIVER_ID | DRIVER_LICENSE | PAYMENT_RECEIPT |
                  VENDOR_INVOICE | SOAT | TECNO | PROPERTY_CARD | INSURANCE_POLICY |
                  DIAGNOSTIC_PHOTO | NOVEDAD_PHOTO | OTHER
VehicleDocKind    SOAT | TECNO | PROPERTY_CARD | INSURANCE_POLICY | OTHER
```

### 4.2 Entidades

**User** — cuenta de acceso
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| email | String @unique | |
| passwordHash | String | bcrypt |
| name | String | |
| role | Role | |
| driverId | String? @unique | solo si role = DRIVER |
| isActive | Boolean @default(true) | desactivar en vez de borrar |
| lastLoginAt | DateTime? | |
| createdAt / updatedAt | DateTime | |

**Driver** — conductor
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| firstName / lastName | String | |
| docType / docNumber | String / String @unique | cédula |
| phone / email / address | String? | |
| licenseNumber / licenseExpiry | String? / DateTime? | |
| bankName / bankAccount / bankAccountType | String? | a dónde paga (referencia) |
| status | DriverStatus @default(ACTIVE) | |
| notes | String? | |
| user | User? | relación inversa 1:1 |
| assignments / contracts / novedades / documents | relaciones | |
| createdAt / updatedAt / deletedAt? | | |

**Vehicle** — vehículo
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| plate | String @unique | con guion: `BCP-242` |
| alias | String | |
| brand / model / year? / color | | |
| vin | String? | chasis |
| status | VehicleStatus @default(ACTIVE) | |
| currentKm | Int? | último odómetro conocido |
| purchaseCost / purchaseDate | Int? / DateTime? | para rentabilidad histórica |
| photoUrl | String? | |
| notes | String? | |
| assignments / transactions / workedDays / maintenances / documents / vehicleDocuments / novedades | relaciones | |
| createdAt / updatedAt / deletedAt? | | |

**VehicleAssignment** — quién maneja qué carro y bajo qué cuota (con historia)
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| vehicleId / driverId | FK | |
| weeklyRate | Int | cuota total semanal pactada |
| adminFee | Int @default(0) | parte que retiene la administración |
| paymentWeekday | Int? | 1=lun … 7=dom, día esperado de pago |
| startDate | @db.Date | |
| endDate | @db.Date? | null = vigente |
| isCurrent | Boolean @default(true) | índice para "asignación vigente" |
| notes | String? | |
| weeklyCharges | relación | |
| `@@index([vehicleId, isCurrent])` |

**WeeklyCharge** — lo que un conductor debe por una semana (generado)
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| assignmentId / vehicleId / driverId | FK | denormalizado para reportes |
| weekStart | @db.Date | lunes de la semana ISO |
| baseAmount | Int | = `assignment.weeklyRate` al generar |
| adjustmentsTotal | Int @default(0) | suma de `ChargeAdjustment` (normalmente ≤ 0) |
| amountDue | Int | `baseAmount + adjustmentsTotal` (persistido, recalculado en cada cambio) |
| amountPaid | Int @default(0) | suma de pagos ligados |
| status | ChargeStatus @default(PENDING) | |
| notes | String? | |
| adjustments / payments | relaciones | |
| `@@unique([assignmentId, weekStart])` |

**ChargeAdjustment** — descuento/recargo a una semana
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| weeklyChargeId | FK | |
| amount | Int | con signo (casi siempre negativo) |
| reason | String | "Viernes Santo", "1 día en taller", "no trabajó martes" |
| createdById | FK User | |
| createdAt | | |

**Transaction** — libro mayor único de plata
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| vehicleId | FK | |
| driverId | String? | para PAYMENT y algunos gastos |
| weeklyChargeId | String? | PAYMENT: la semana que abona |
| date | @db.Date | fecha del movimiento |
| kind | TxKind | |
| direction | TxDirection | IN para PAYMENT, OUT para EXPENSE/MAINTENANCE |
| amount | Int | |
| pendingAmount | Int @default(0) | saldo que quedó debiendo esa transacción |
| category | String? | subtipo: "SOAT", "Parqueadero", "Cambio de aceite"… |
| odometerKm | Int? | |
| notes | String? | la observación del Excel |
| source | String? | `import:excel` \| `import:whatsapp` \| `manual` |
| createdById | FK User | |
| createdAt / updatedAt / deletedAt? | | |
| documentLinks | relación (DocumentLink) | 1 transacción ↔ N documentos |
| `@@index([vehicleId, date])` `@@index([kind, date])` |

**Maintenance** — detalle de mantenimiento (además de la Transaction MAINTENANCE)
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| vehicleId | FK | |
| transactionId | String? | la Transaction OUT asociada, si existe |
| date | @db.Date | |
| odometerKm | Int? | |
| category | String | aceite, llantas, frenos, distribución, suspensión, eléctrico, tecno, otro |
| description | String | |
| cost | Int | |
| vendorName | String? | taller / almacén |
| nextServiceKm / nextServiceDate | Int? / @db.Date? | para alertas de próximo mantenimiento |
| createdById | FK | |
| createdAt / updatedAt | | |

**WorkedDay** — día operativo por vehículo
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| vehicleId | FK | |
| date | @db.Date | |
| status | WorkedStatus | |
| notes | String? | |
| createdById | FK | |
| `@@unique([vehicleId, date])` |

**Novedad** — reporte del conductor
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| vehicleId | FK | vehículo asignado al conductor en ese momento |
| reportedById | FK User | conductor |
| category | NovedadCategory | |
| description | String | |
| location | String? | texto libre o "lat,lng" |
| occurredAt | DateTime | cuándo pasó (lo pone el conductor) |
| status | NovedadStatus @default(ABIERTA) | |
| assignedToId | String? FK User | admin/owner que lo atiende |
| resolvedAt | DateTime? | |
| resolvedById | String? FK User | |
| resolutionNote | String? | |
| photos | NovedadPhoto[] | |
| createdAt / updatedAt | | |
| `@@index([status, createdAt])` `@@index([vehicleId])` |

**NovedadPhoto**
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| novedadId | FK | |
| storageKey | String | key en R2 |
| mimeType / sizeBytes | | |
| capturedAt | DateTime? | EXIF si está disponible |

**DriverContract** — contrato del conductor (los datos + el archivo)
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| driverId | FK | |
| vehicleId | String? | vehículo objeto del contrato |
| status | ContractStatus @default(DRAFT) | |
| startDate | @db.Date | |
| endDate | @db.Date? | |
| weeklyRate | Int | cuota pactada en el contrato |
| depositAmount | Int? | depósito / garantía |
| terms | String? | cláusulas o notas relevantes |
| signedAt | DateTime? | |
| documentId | String? FK Document | el PDF/imagen firmado |
| createdById | FK | |
| createdAt / updatedAt | | |

**Document** — cualquier archivo (factura, comprobante, contrato, foto legal)
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| kind | DocKind | |
| title | String | |
| storageKey | String | key en R2 |
| mimeType / sizeBytes | | |
| uploadedById | FK User | |
| capturedAt | DateTime? | fecha del hecho (EXIF o del mensaje de WhatsApp) |
| vehicleId / driverId | String? | contexto |
| **metadatos de factura** (opcionales, para OCR futuro): | | |
| vendorName / vendorNit | String? | |
| invoiceNumber / cufe | String? | factura electrónica colombiana |
| amount | Int? | total de la factura |
| issueDate | @db.Date? | |
| links | DocumentLink[] | |
| createdAt / updatedAt | | |

**DocumentLink** — junta documento ↔ transacción (N:M)
| campo | tipo | nota |
|---|---|---|
| documentId / transactionId | FK | |
| `@@unique([documentId, transactionId])` |

**VehicleDocument** — documento legal con vencimiento (alimenta alertas)
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| vehicleId | FK | |
| docKind | VehicleDocKind | SOAT, TECNO, tarjeta de propiedad, póliza |
| number | String? | |
| issueDate / expiryDate | @db.Date | |
| insurer | String? | |
| cost | Int? | |
| documentId | String? FK Document | el escaneo |
| createdAt / updatedAt | | |

**AuditLog** — rastro de cambios
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| actorId | FK User | |
| action | String | `payment.create`, `charge.adjust`, `novedad.resolve`… |
| entity / entityId | String | |
| before / after | Json? | snapshot |
| ip / userAgent | String? | |
| createdAt | DateTime | |

**Notification** — cola/registro de avisos enviados
| campo | tipo | nota |
|---|---|---|
| id | cuid | |
| recipientId | FK User | |
| channel | String | `email` \| `whatsapp` \| `inapp` |
| type | String | `payment.received`, `novedad.created`, `doc.expiring`… |
| payload | Json | |
| status | String | `pending` \| `sent` \| `failed` \| `read` |
| sentAt / readAt | DateTime? | |
| createdAt | | |

### 4.3 Decisiones de modelado (por qué así)

1. **`VehicleAssignment` + `WeeklyCharge` + `ChargeAdjustment`** son la columna vertebral. La cuota no pertenece al carro ni al conductor: pertenece a la *asignación*, y cambia con el tiempo. Los descuentos por día no trabajado / festivo se modelan como ajustes a la semana → coincide exactamente con cómo el negocio razona ("cuota semana 16–21 mar, se descontó día y medio").
2. **Un solo `Transaction`** discriminado por `kind` + `direction`. Reportes financieros en una query. Los pagos referencian su `WeeklyCharge`; el saldo de la semana = `amountDue − amountPaid`.
3. **`Document` + `DocumentLink`** resuelve las tres realidades: 1 factura → N transacciones, 1 comprobante → 1 pago, 1 foto de diagnóstico → 0 transacciones.
4. **`DriverContract` apunta a un `Document`**: el archivo vive en object storage; el registro tiene los campos de negocio.
5. **Soft-delete** en todo lo financiero y de personas. **`AuditLog`** en cada mutación. Es una app de plata con varios usuarios.
6. **`Maintenance` separado** de la Transaction para tener los campos de programación (`nextServiceKm`, `nextServiceDate`) limpios.
7. **Fechas de calendario `@db.Date`** → elimina el bug de zona horaria de raíz.

---

## 5. Estrategia de datos e importación

Objetivo: **empezar la base de datos con TODO lo que ya existe**, sin perder nada, y con el financiero reconciliado.

### 5.1 Reset y migración inicial

1. Crear Postgres en Neon. Configurar `DATABASE_URL`.
2. Reescribir `prisma/schema.prisma` (sección 4), `provider = "postgresql"`.
3. Borrar `prisma/flotamanager.db` y la migración `20260505183149_init`.
4. `prisma migrate dev --name init` → **una** migración limpia.

### 5.2 Seed (`prisma/seed.ts`)

- 5 vehículos (tabla 1.x)
- Usuarios: 1 OWNER (Carlos), 1 ADMIN (Sara), N DRIVER (uno por conductor confirmado) con contraseña temporal + forzar cambio en primer login
- Conductores + `VehicleAssignment` vigente con `weeklyRate` / `adminFee` / `paymentWeekday` **confirmados por el dueño**
- `VehicleDocument` inicial con las fechas de SOAT/tecno conocidas (del archivo viejo `Control_Negocio`, a validar)

### 5.3 Importador de Excel (`prisma/import-excel.ts`)

Lee `HdvCarros/Carros.xlsx` directo con un parser de xlsx (no filas hardcodeadas). Hoja **BASE DE DATOS PRINCIPAL**:

| Columna Excel | Destino |
|---|---|
| PLACA | → Vehicle (mapeo `BCP242` → `BCP-242`) |
| FECHA | → `Transaction.date` (@db.Date) |
| KILOMETROS | → `Transaction.odometerKm` + actualizar `Vehicle.currentKm` si es mayor |
| TIPO DE OPERACIÓN | INGRESO→PAYMENT/IN · GASTO→EXPENSE/OUT · MANTENIMIENTO→MAINTENANCE/OUT |
| TIPO DE MANTENIMIENTO | → `Transaction.category` + `Maintenance.category` |
| VALOR | → `Transaction.amount` |
| VALOR PENDIENTE | → `Transaction.pendingAmount` |
| OBSERVACION | → `Transaction.notes` |

- MANTENIMIENTO → además crea `Maintenance`
- PAYMENT → intenta ligar a `WeeklyCharge` por vehículo + semana de la fecha; si no existe, la genera
- Recupera las 3 filas que el importador viejo saltó:
  - `BOV856 · 30 mar 2026 · pendiente $70.000 "QUEDA OK"` → Transaction ADJUSTMENT o pago de pendiente
  - `BPN190 · 12 ago 2025 · $0 "NO TRABAJO"` → `WorkedDay(NOT_WORKED)`
  - fila sin placa `6 ago 2025 "REVISAR CONSIGNACION"` → nota en el vehículo o se descarta
- `source = "import:excel"` en todo
- **Criterio de aceptación (al importar):** `SUM(amount)` de las transacciones importadas = **$43.555.700**
  (post-import bajó a **$42.048.500** al aplicar la regla 50/50 del BCP-242 —
  todos los gastos de ese carro van a la mitad de Cale, ver `HANDOFF.md`)

### 5.4 Importador de WhatsApp (`prisma/import-whatsapp.ts`) — pendiente de archivos

Entrada: exports de WhatsApp (`_chat.txt` + media) en `HdvCarros/whatsapp/<chat>/`.

Proceso:

1. Parsear `_chat.txt`: fecha/hora, remitente, texto, referencias a adjuntos
2. Clasificar mensajes/adjuntos:
   - **Comprobante Nequi** (imagen tipo "Comprobante de pago / Envío a banco") → extraer monto, fecha, referencia → `Transaction PAYMENT` + `Document(PAYMENT_RECEIPT)` ligado; ligar a `WeeklyCharge` de esa semana/vehículo
   - **Factura electrónica** (imagen con NIT/CUFE/ítems) → `Document(VENDOR_INVOICE)` + `Transaction EXPENSE/MAINTENANCE`; una factura puede generar varias transacciones (líneas)
   - **Foto de daño / incidente + descripción** → `Novedad` histórica (status según el hilo) + `NovedadPhoto`
   - **Texto operativo** ("está en el taller", "no trabajó hoy", "se le descuenta X") → `WorkedDay` / `ChargeAdjustment` según corresponda
3. Todo con `source = "import:whatsapp"` y `capturedAt` = fecha del mensaje
4. Lo ambiguo se importa marcado `needsReview = true` (o con una nota) para que el Admin lo confirme en la UI

**Limitaciones a comunicar al dueño:**

- Las **notas de voz** no se transcriben automáticamente. Si hay información solo en audio, hay que pasarla a texto manualmente (se listan cuáles).
- Ligar una foto suelta a un monto exacto a veces necesita el mensaje contiguo; lo que no sea claro queda para revisión manual.
- Chats muy grandes se procesan por lotes.
- **Antes de escribir en la base de datos** se entrega un informe de "qué se encontró y cómo se va a mapear" para aprobación.

### 5.5 Importador de documentos (`prisma/import-documents.ts`)

Recorre `HdvCarros/<PLACA (ALIAS)>/<mes>/*.jpeg` (~38 archivos):

- Sube cada archivo a R2 (`storageKey`)
- Crea `Document` con `kind` inferido del nombre:
  - `Entrega* / Comprobante*` → `PAYMENT_RECEIPT` → liga (por fecha + vehículo) al `Transaction PAYMENT` más cercano
  - `Factura*` → `VENDOR_INVOICE` → liga a `Transaction EXPENSE/MAINTENANCE` de fecha y vehículo cercanos; las que no casen quedan sin ligar (se enlazan a mano en la UI)
  - `Revision* / Fuga* / Informe*` → `DIAGNOSTIC_PHOTO` → `vehicleId`, sin transacción
- `capturedAt` = fecha en el nombre del archivo

### 5.6 Hueco septiembre 2025 – febrero 2026

El propio `Carros.xlsx` salta de 27 ago 2025 a 16 mar 2026. **Decisión pendiente del dueño:**

- Si esos meses existen en WhatsApp / historial de Nequi / otra hoja → se importan en 5.4 o en un import puntual
- Si no existen → la app muestra "sin datos registrados" en ese rango y se acepta

### 5.7 `Carros.xlsx` como respaldo

Tras el corte, la app es la fuente de verdad. El Excel queda como respaldo histórico de solo lectura.

---

## 6. Módulos — detalle funcional

### 6.1 Autenticación

- Login email + contraseña. Sesión persistente (JWT, no se cierra al cerrar el navegador).
- Rol en el token. Redirección por rol: DRIVER → `/`(driver), OWNER/ADMIN → dashboard.
- Primer login de conductores: forzar cambio de contraseña.
- Recuperación de contraseña por email (Resend). Rate limiting en el endpoint de login.
- Middleware protege todo salvo `/login`.

### 6.2 Portal Conductor (DRIVER) — solo novedades

Pantalla única + detalle:

- **Reportar novedad:** categoría (chips), descripción (textarea), **fotos** (cámara del celular, varias), fecha/hora del hecho (por defecto ahora), ubicación opcional. Botón grande "Enviar".
- **Mis novedades:** lista con estado (Abierta / En revisión / Resuelta) y fecha. Al abrir: ve su descripción, sus fotos, y la nota de resolución si la hay.
- Header: placa + alias de su vehículo asignado.
- Mobile-first absoluto. Funciona con conexión mala (subida de fotos con reintento).
- **Nada más.** Sin menú de finanzas, sin saldos, sin otros vehículos.

### 6.3 Novedades (OWNER / ADMIN)

- **Bandeja** con filtros: estado, vehículo, conductor, categoría, rango de fechas. Orden por más reciente. Contador de "Abiertas".
- Detalle: descripción, fotos (visor), datos del conductor y vehículo, timeline. Acciones: cambiar estado, asignar responsable, agregar nota de resolución, marcar Resuelta.
- Aparece en el **feed en tiempo real** del dashboard del owner al crearse.
- Notificación (email / WhatsApp) al owner y admin cuando entra una novedad.

### 6.4 Pagos (OWNER / ADMIN)

- **Registrar pago:** vehículo → conductor (auto por asignación) → semana que cubre (selector, por defecto la semana en curso) → monto → fecha → adjuntar comprobante Nequi (foto) → nota.
  - Al guardar: crea `Transaction PAYMENT`, actualiza `WeeklyCharge.amountPaid` y `status`, liga el `Document`.
- **Lista de pagos:** filtros por vehículo, conductor, mes. Columnas: fecha, carro, conductor, semana, monto, pendiente, comprobante.
- **Vista semanal de cartera:** por cada asignación vigente, la semana en curso → cuánto debe, cuánto pagó, estado. Semáforo. "Quién no ha pagado esta semana".

### 6.5 Gastos y mantenimientos (OWNER / ADMIN)

- **Registrar gasto:** vehículo → tipo (gasto / mantenimiento) → categoría → monto → fecha → km (opcional) → **adjuntar factura** → nota.
  - Mantenimiento: además pide `vendorName`, `nextServiceKm` / `nextServiceDate` opcionales.
  - Una factura puede dividirse en varias líneas (varias transacciones ligadas al mismo `Document`).
- **Lista** con filtros. Indicador de facturas faltantes (transacción sin `DocumentLink`).

### 6.6 Vehículos

- Lista con estado (activo / taller / inactivo / vendido), alias, km, conductor actual.
- Ficha: datos, conductor y cuota vigente, historial de asignaciones, km, documentos legales con vencimiento, últimas transacciones, novedades del vehículo. El **historial completo de taller** vive en la Hoja de vida (§6.16); la ficha enlaza a ella (solo OWNER).
- Editar: estado, km, notas, fechas SOAT/tecno.
- Enlaces a portales oficiales (RUNT, FASECOLDA, SIMIT).

### 6.7 Conductores

- CRUD. Ficha: datos personales, documento, licencia y vencimiento, datos bancarios, asignación vigente, contratos, novedades reportadas, historial de pagos (para el owner/admin).
- Crear conductor → opción de crear su cuenta de acceso (User rol DRIVER) y enviarle credenciales.
- Cambiar de vehículo: cierra la asignación vigente (`endDate`, `isCurrent=false`) y abre una nueva.

### 6.8 Asignaciones y cuotas

- Al crear/editar una asignación: `weeklyRate`, `adminFee`, `paymentWeekday`, fechas.
- Cambiar la cuota a futuro = nueva asignación (mantiene la historia).

### 6.9 Cargos semanales (motor)

- Job / acción que **genera `WeeklyCharge`** para cada asignación vigente, por semana (lunes ISO). Se puede correr manual ("generar semana actual") y/o programado.
- `amountDue = baseAmount + Σ adjustments`.
- Al registrar un ajuste (descuento por día no trabajado, festivo): recalcula `amountDue` y `status`.
- Integración con **Días trabajados:** marcar un día como `NOT_WORKED` / `WORKSHOP` puede sugerir (o crear) un `ChargeAdjustment` proporcional.

### 6.10 Días trabajados

- **Matriz mensual:** vehículos en filas, días en columnas. Click para marcar WORKED / NOT_WORKED / WORKSHOP / HOLIDAY. Nota por día.
- Vista rápida "hoy": qué carros faltan por marcar.
- Feed alimenta reportes de disponibilidad y sugerencias de ajuste de cuota.

### 6.11 Documentos

- Biblioteca con filtros por tipo, vehículo, conductor, mes.
- Subir documento → clasificar (kind) → asociar a vehículo / conductor / transacción(es).
- Visor de imágenes y PDF integrado.
- Vista "por carro / por mes" (réplica de la estructura de Drive actual).
- Transacciones muestran sus documentos ligados; documentos muestran sus transacciones.

### 6.12 Contratos

- CRUD de `DriverContract`. Estado (borrador / activo / finalizado / terminado).
- Subir el PDF o imagen del contrato firmado → queda como `Document(DRIVER_CONTRACT)` ligado.
- Campos: tarifa pactada, depósito, fechas, cláusulas/notas.
- Alerta cuando un contrato activo no tiene documento adjunto.
- El conductor **no** ve esto en su portal (v4). Si más adelante se decide mostrarle su contrato en solo lectura, es un cambio menor.

### 6.13 Dashboard

**OWNER:**

- **Feed en tiempo real** (auto-refresh 15–20s): últimos pagos entrantes, últimas novedades, últimos gastos
- Ingresos del mes vs mes anterior, balance del mes
- Cartera: quién debe esta semana, total pendiente por cobrar
- Alertas: SOAT/tecno por vencer, contratos sin documento, transacciones sin factura, mantenimientos próximos por km
- Ingresos por carro (cards)

**ADMIN:**

- Qué falta registrar hoy/esta semana (pagos, días trabajados)
- Novedades abiertas
- Últimos registros propios
- Accesos rápidos: registrar pago, registrar gasto

### 6.14 Reportes — catálogo completo

**Pagos / cartera**
- Feed histórico de pagos (fecha, carro, conductor, semana, monto, comprobante)
- Cartera por semana: due / paid / pendiente / estado, por asignación
- Pendientes por cobrar + antigüedad (aging: 0–7, 8–14, 15–30, +30 días)
- Cumplimiento por conductor: % semanas pagadas completas y a tiempo, atraso promedio en días

**Finanzas**
- Ingresos vs gastos por mes (histórico completo)
- Ingresos vs gastos por vehículo
- Rentabilidad por vehículo: ingresos, gastos, mantenimiento, utilidad neta, ratio costos/ingresos, % margen
- Costo por kilómetro por vehículo
- Balance del período (mensual / trimestral / anual), comparativa entre vehículos
- Mejor / peor mes; mejor / peor vehículo (insights automáticos)

**Operación**
- Días trabajados vs no trabajados vs taller, por vehículo y por mes
- Disponibilidad de flota (% días operativos)
- Impacto de días no trabajados en la cuota (Σ ajustes por vehículo)

**Mantenimiento**
- Gasto de mantenimiento por vehículo y por categoría
- Historial por vehículo con factura adjunta
- Próximos mantenimientos (por km recorrido vs `nextServiceKm`, o por fecha)
- Frecuencia de intervención por vehículo

**Novedades**
- Feed en tiempo real
- Abiertas / en revisión / resueltas; tiempo promedio de resolución
- Novedades por vehículo, por conductor, por categoría
- Tendencia mensual

**Legal**
- SOAT y tecnomecánica: vigentes, por vencer (30/15/7 días), vencidas
- Contratos activos y su vigencia

**Conductor (scorecard, para el owner)**
- Por conductor: pagos (cumplimiento), novedades reportadas, días trabajados del vehículo, tiempo en la flota

**Exportación:** cada reporte exportable a Excel y PDF (fase 7 / backlog).

### 6.16 Hoja de vida del vehículo (solo OWNER)

- Módulo dedicado (`/hoja-de-vida`), exclusivo del dueño. Sara (ADMIN) no lo ve
  en el menú y la ruta le responde "no encontrado" (permiso `vehicleHistory:read`
  en `lib/auth/policy.ts`; las páginas hacen `notFound()` si el rol no lo tiene,
  mismo patrón que `vehicles/[plate]/edit`).
- **Selector de carro** → línea de tiempo completa de ese vehículo, agrupada por año:
  - **Taller / repuestos:** todos los `Maintenance` del carro — categoría, descripción,
    fecha, taller (`vendorName`), kilometraje, costo, y link a la **factura** ligada
    (`Document`) si existe. También el "próximo servicio" (km / fecha) si se registró.
  - **Novedades mecánicas y accidentes:** las `Novedad` del carro con categoría
    `MECANICO` o `ACCIDENTE`, con su estado y link al detalle.
- **Buscador** de texto (insensible a acentos y mayúsculas, `normalizeText`): escribir
  "batería" deja solo las entradas de batería; "llanta", solo llantas; etc. Busca en
  categoría + descripción + taller.
- **Chips por categoría** presentes en el carro, con conteo, para filtrar de un toque.
- Cabecera con nº de intervenciones, gasto total de taller y fecha de la última.
- **Solo lectura.** Las intervenciones se siguen creando desde *Nueva transacción →
  Mantenimiento* (§6.5); este módulo solo consulta. Sin cambios de schema.

### 6.17 Semáforo de cuota semana a semana (3 roles)

Servicio único `lib/services/cuota-status.ts` (`getCuotaStatus(vehicleId)` /
`getCuotaStatusFlota()`); misma lógica para conductor, admin y dueño, cambia solo el
monto mostrado (**bruto** = `weeklyRate + adminFee` para el conductor; **neto** =
`weeklyRate` para la cartera de owner/admin).

- **Ancla:** semana del último pago de la asignación (fallback `startDate`). Desde ahí
  se listan **todas** las semanas hasta la actual — pagadas y no pagadas.
- **Cada semana** lleva: cuota base, descuentos aplicados (`ChargeAdjustment`, con
  concepto y monto), descuentos **en trámite** (transacciones `PENDING`, §6.18), lo
  pagado, el saldo y su estado (`PAGADA` / `PARCIAL` / `PENDIENTE` / `EN_CURSO`).
- **Deuda actual:** cada semana **anterior** a la actual sin pagar suma su saldo
  **completo**; la semana **en curso**, si ya pasó el día de pago, suma
  `saldo × min(díasAtraso, 7) / 7`. Nunca se infla: solo cuenta lo registrado.
- **Front (los 3 roles):** encabezado con la **semana actual** (número + rango de
  fechas), el **día de pago** rotulado, tira L-M-M-J-V-S-D con hoy resaltado, y el
  **historial** semana por semana (`components/pagos/HistorialCuotas.tsx`, compartido).
  - Conductor: `/portal/cuota` (bruto). Owner/Admin: dentro de `/pagos` (neto) y en la
    ficha del vehículo. Reporte matriz semanas × carros: `/reports/semanas`.

### 6.18 Aprobación de descuentos a la cuota (OWNER)

Cuando la **ADMIN** registra un gasto o mantenimiento y marca *"descontar de la cuota
de esta semana"*, la transacción nace `approvalStatus = PENDING` y **no** crea el
`ChargeAdjustment`: el descuento no toca la cartera ni el semáforo del conductor hasta
que el **OWNER** lo aprueba. (Si el que registra es el OWNER, entra directo.)

- **Bandeja `/aprobaciones`** (`approvals:read` = OWNER + ADMIN; `approvals:decide` =
  solo OWNER): lista las solicitudes pendientes con carro, monto, semana afectada,
  quién la pidió y la **factura** (miniatura / link con URL firmada). El OWNER
  **Aprueba** (crea el `ChargeAdjustment` negativo en la `WeeklyCharge` de la semana
  del gasto, `kind = GASTO | MANTENIMIENTO`, ligado por `transactionId`) o **Rechaza**
  (con motivo; la transacción queda en el libro sin tocar la cuota).
- **Avisos in-app:** al OWNER cuando hay algo por aprobar (badge en el sidebar + alerta
  en el dashboard); a la ADMIN cuando su solicitud se resuelve.
- **Modelo:** `Transaction.approvalStatus / approvedById / approvedAt / rejectionReason`;
  `ChargeAdjustment.kind` (enum `DIA_NO_TRABAJADO | GASTO | MANTENIMIENTO | MANUAL`) +
  `transactionId` — reemplazan el hack anterior de meter `[tx:<id>]` en el texto.
  Servicio: `lib/services/approvals.ts`.

### 6.19 Portal del taller (MECANICO)

Portal aparte (`/taller`, mobile-first) con el mismo patrón que el portal del conductor:
proxy restringe al rol, layout propio, login por **código** (provider `mechanic-code` en
`auth.ts`; el código vive en `User.accessCode`). El OWNER lo administra en `/mecanico`
(`getMecanicoAccess` / `regenerateMecanicoCode`, `POST /api/mecanico/codigo`).

- **Inbox** (`/taller`): todas las novedades de la flota, abiertas primero. El mecánico
  recibe una `Notification` por **cada** novedad que reporta un conductor
  (`notifyNovedadCreated` notifica OWNER + ADMIN + MECANICO).
- **Novedad** (`/taller/novedad/[id]`): ve descripción + fotos del conductor; escribe el
  **diagnóstico** (`Novedad.mechanicNotes`) y **agenda la cita** (`appointmentAt` +
  `appointmentNote`, estado → `AGENDADA`). `PATCH /api/novedades/[id]/cita` →
  `setAppointment` → `notifyCitaTaller` avisa al **conductor del carro y al OWNER**. La
  cita aparece en `/novedades/[id]` (owner/admin) y en `/portal/[id]` (conductor).
- **Registrar trabajo** (`/taller/registrar`): `registerWorkshopVisit` crea
  `Transaction` (MAINTENANCE, `approvalStatus APPROVED`, `source 'mecanico'`) +
  `Maintenance` + `Document` factura (`VENDOR_INVOICE`) y fotos (`DIAGNOSTIC_PHOTO`)
  ligados por `DocumentLink`. Actualiza `currentKm`. Si viene de una novedad, la deja
  `RESUELTA`. **Entra directo** — el mecánico es de confianza (decisión de Cale). No toca cuotas.
- **Hojas de vida** (`/taller/carros`, `/taller/carros/[plate]`): reusan
  `getVehicleHistory` + `VehicleHistoryTimeline` (que ahora muestra factura **y** fotos).

Acciones RBAC: `taller:read`, `maintenance:register` (+ OWNER/ADMIN), `novedades:appointment`
(+ OWNER/ADMIN), `mecanico:manage` (solo OWNER).

### 6.15 Notificaciones y tiempo real

- **En pantalla:** dashboard del owner con auto-revalidación cada 15–20s (endpoint `/api/feed`). Suficiente para el volumen del negocio.
- **Push:**
  - `payment.received` → email (y opcional WhatsApp) al owner: "Pago BOV-856 · Fabian Rico · $270.000 · semana 14–20 abr"
  - `novedad.created` → email/WhatsApp al owner y admin
  - `doc.expiring` (SOAT/tecno 30/15/7 días) → email al owner
  - `payment.overdue` (conductor sin pagar X días después de su `paymentWeekday`) → email al owner y admin
- Canal WhatsApp: WhatsApp Business API o servicio equivalente. Si no se consigue a tiempo, arranca solo con email.
- Opcional futuro: push instantáneo en pantalla con Supabase Realtime o Pusher; notificaciones web (PWA).

---

## 7. Fases de entrega

Cada fase: objetivo, alcance, fuera de alcance, entregable, criterios de aceptación. Estimaciones en días de desarrollo efectivo.

> **Estado a 8 sep 2026:** P0 · P1 · P2 · P3 · P4 · P5 · P6 · P7 · P8 · P9 · P10 ✅ completados
> y verificados (rama `feat/v4-fundacion`, PR #1). Falta: deploy a Vercel.
> Detalle: ver `HANDOFF.md`.

### P0 — Higiene y fundaciones · ½ día — ✅ HECHO

**Objetivo:** dejar el repositorio sano antes de construir.
**Alcance:**
- `.gitignore`: `prisma/*.db`, `prisma/*.db-journal`, `/HdvCarros/`, `*.zip`, `/storage/`, `.env*`
- Sacar del staging la `.db`, `HdvCarros/` y el `.zip` (mantener local como fuente de importación)
- Rama de trabajo (`feat/v4-fundacion`), commit del trabajo actual con mensaje en español
- Arreglar los 4 errores de ESLint de `Sidebar.tsx`
- Documento `SPEC.md` (este) en el repo

**Criterios de aceptación:** `git status` limpio salvo la rama; `npm run lint` sin errores; `npm run build` verde; ningún secreto ni binario de datos rastreado.

### P1 — Fundación de datos · 4–6 días — ✅ HECHO

**Objetivo:** base de datos definitiva poblada con todo lo que existe hoy.
**Alcance:**
- PostgreSQL en Neon; `DATABASE_URL` en `.env.local` y en el deploy
- Reescribir `prisma/schema.prisma` (sección 4); `prisma migrate reset` + una migración `init`
- `lib/db.ts` a Postgres (quitar adapter better-sqlite3)
- `lib/storage/` con driver R2 + driver local; bucket R2 creado
- `domain/money.ts`, `domain/date.ts`, `domain/errors.ts`
- `prisma/seed.ts` (vehículos, usuarios, asignaciones vigentes — con datos confirmados por el dueño)
- `prisma/import-excel.ts` (sección 5.3)
- `prisma/import-documents.ts` (sección 5.5)
- `prisma/import-whatsapp.ts` (sección 5.4) — **si los archivos están disponibles**; si no, se entrega el parser y se corre después
- Ajustar las páginas existentes al nuevo schema (cambios de nombres de campos/relaciones) — mínimo para que compile y funcione

**Fuera de alcance:** UI nueva, roles nuevos, reportes nuevos.
**Entregable:** app corriendo sobre Postgres con datos reales cargados.
**Criterios de aceptación:**
- `SUM(Transaction.amount)` `WHERE source='import:excel'` = **$43.334.000**
  (era $43.555.700 antes de la corrección 50/50 del BCP-242)
- 5 vehículos, N conductores, asignaciones vigentes con cuota
- Los ~38 documentos subidos a R2 y visibles como `Document`
- `npm run build` verde; dashboard, vehículos, transacciones y reportes siguen funcionando

### P2 — Arquitectura en capas + RBAC + deuda · 3–4 días — ✅ HECHO

**Objetivo:** estructura correcta antes de sumar features.
**Alcance:**
- Mover toda la lógica de páginas a `lib/services/*`
- `lib/validators/*` con Zod; usar en API y formularios
- `lib/auth/policy.ts` con `assertCan`; 3 roles en el modelo `User` y en el JWT (aún sin UI de conductor)
- Handler de errores compartido; patrón `Result<T>`; componente `<ErrorMessage>`
- `lib/audit.ts` y escritura de `AuditLog` en las mutaciones existentes
- Corregir: bug de zona horaria (fechas a `@db.Date` + helpers), colores de gráficas, `middleware` → `proxy` si aplica en Next 16
- `NEXTAUTH_SECRET` y validación de env en `lib/env.ts`

**Fuera de alcance:** features de usuario.
**Entregable:** mismo comportamiento, arquitectura limpia.
**Criterios de aceptación:** ninguna query Prisma ni cálculo de negocio en `app/**`; `assertCan` cubre todos los endpoints; sin `any`; sin `console.log`; lint y build verdes.

### P3 — Auth 3 roles + Portal Conductor (Novedades) · 4–6 días — ✅ HECHO (sin email)

**Objetivo:** los conductores entran y reportan novedades; owner/admin las gestionan.
**Alcance:**
- Login por rol; primer cambio de contraseña; recuperación por email
- Cuentas DRIVER (seed + creación desde la ficha de conductor)
- Layout `(driver)` mínimo
- Módulo Novedades: modelo, API, `lib/services/novedades.ts`
  - DRIVER: reportar (fotos + descripción + categoría + fecha + ubicación), ver las suyas
  - OWNER/ADMIN: bandeja, filtros, detalle, cambio de estado, nota de resolución
- Subida de fotos a R2 con reintento (celular, conexión mala)
- Notificación `novedad.created` por email a owner y admin

**Fuera de alcance:** pagos, reportes.
**Entregable:** portal de conductor operativo.
**Criterios de aceptación:** un DRIVER solo ve su pantalla de novedades (verificado con policy tests); crea novedad con 3 fotos desde el celular; owner la ve y la resuelve; se envía el email.

### P4 — Pagos, cartera y cargos semanales + Dashboard Owner · 5–7 días — ✅ HECHO (30-ago-2026)

> Notas de implementación: los avisos `payment.received` / `payment.overdue` son
> **in-app** (`Notification`), sin email (decisión del dueño). El feed del dashboard
> es **polling** cada 20 s (`/api/feed`), no Realtime. `weeklyRate` guarda lo que le
> llega a Cale (Sara descuenta su fee antes de consignar). El motor generó el
> histórico completo de cuotas → la cartera queda inflada hasta que Cale la depure.
> Ver `HANDOFF.md`.

**Objetivo:** el corazón del negocio — pagos entrantes visibles en tiempo real.
**Alcance:**
- `WeeklyCharge` + `ChargeAdjustment` + motor de generación (6.9)
- Registrar pago (6.4) con comprobante; actualiza cargo semanal
- Lista de pagos + vista semanal de cartera + "quién no ha pagado"
- Registrar gasto/mantenimiento (6.5) con factura
- Dashboard OWNER con feed en tiempo real (`/api/feed`, auto-refresh) + alertas
- Dashboard ADMIN (qué falta hoy)
- Notificaciones `payment.received` y `payment.overdue` por email

**Entregable:** owner ve pagos y novedades "en vivo"; admin registra la operación completa.
**Criterios de aceptación:** registrar un pago actualiza el cargo semanal y aparece en el feed del owner en ≤ 20s; la cartera semanal cuadra contra las transacciones; se envían las notificaciones.

### P5 — Documentos + facturas + contratos · 4–5 días — ✅ HECHO (30-ago-2026)

> Notas: contratos = solo el PDF firmado + datos básicos (fecha, tarifa,
> depósito, notas), sin CRUD de cláusulas (decisión del dueño). Facturas: ligar a
> N gastos + partir la factura en líneas de gasto. Borrado de documento = soft
> (`Document.deletedAt`), el archivo en Storage se conserva.

**Objetivo:** gestión documental completa.
**Alcance:**
- Biblioteca de documentos (6.11): subir, clasificar, asociar, visor imagen/PDF, vista por carro/mes
- Ligado 1 factura ↔ N transacciones desde la UI
- Contratos (6.12): CRUD, subir PDF firmado, alerta de contrato sin documento
- Enlace factura ↔ transacción en las vistas de gastos

**Entregable:** todo documento (comprobante, factura, contrato, foto legal) vive en la app y está asociado.
**Criterios de aceptación:** subir una factura y dividirla en 3 líneas ligadas; abrir un contrato y ver su PDF; el dashboard lista transacciones sin factura y contratos sin documento.

### P6 — Días trabajados + Reportes completos · 5–7 días — ✅ HECHO (30-ago-2026)

> Notas: los 6 reportes nuevos (`/reports/{cartera,mantenimiento,novedades,legal,
> operacion,conductores}`) + `/reports/global` verificados en el navegador con los
> 3 roles. Fix P6-cierre: las gráficas de Recharts no pintaban en el primer render
> (bug animación Recharts 3 + React 19 StrictMode) → `isAnimationActive={false}` en
> todas las series. Fix: "Quitar la marca" en la matriz de días borra la fila
> (`DELETE /api/worked-days`) en vez de marcarla WORKED.

**Objetivo:** visibilidad total.
**Alcance:**
- Días trabajados (6.10): matriz mensual, vista "hoy", integración con ajustes de cuota
- Todos los reportes de la sección 6.14 (sin exportación)
- Insights automáticos en el reporte global

**Entregable:** catálogo de reportes navegable.
**Criterios de aceptación:** cada reporte de 6.14 existe, carga con los datos reales y es coherente con el dashboard; la matriz de días trabajados permite marcar un mes completo.

### P7 — Alertas legales + Notificaciones · 3–4 días — ✅ HECHO (30-ago-2026)

> Notas: sin canal externo activo en Fase A → los avisos `doc.expiring` y
> `payment.overdue` son **in-app** (`Notification`), idempotentes por `dedupeKey`.
> Motor: `src/lib/services/alerts.ts` (`runAlertSweep`). Disparo: `GET/POST
> /api/alerts/sweep` (cron con `Authorization: Bearer $CRON_SECRET`, o sesión
> OWNER/ADMIN), `vercel.json` con cron diario 12:00 UTC, y `npm run alertas:generate`.
> El botón "Revisar vencimientos" en `/notificaciones` lo corre a mano.
> `src/lib/notify-external.ts` despacha email (Resend) / WhatsApp si las variables
> de entorno están seteadas; si no, no-op silencioso.

**Objetivo:** que la app avise sola.
**Alcance:**
- `VehicleDocument` con SOAT/tecno/póliza y vencimientos → alertas dashboard
- Job de alertas: `doc.expiring` a 30/15/7 días por email
- Canal WhatsApp para `payment.received` y `novedad.created` (si la API está disponible)
- Centro de notificaciones in-app (campana) para owner/admin

**Entregable:** alertas automáticas legales y operativas.
**Criterios de aceptación:** al cargar una fecha de SOAT a 20 días, el owner recibe email y ve la alerta en el dashboard.

### P8 — Hoja de vida del vehículo · 1 día — ✅ HECHO (31-ago-2026)

**Objetivo:** que el dueño vea de un golpe todo lo que se le ha hecho a un carro.
**Alcance (§6.16):**
- Ruta `/hoja-de-vida` (selector) + `/hoja-de-vida/[plate]` (línea de tiempo), solo OWNER.
- Nueva acción RBAC `vehicleHistory:read` (primera acción solo-OWNER en `policy.ts`).
- `lib/services/vehicle-history.ts`: fusiona `Maintenance` + `Novedad` (MECANICO/ACCIDENTE) por carro.
- Buscador de texto (`normalizeText`) + chips por categoría, filtro en el cliente.
- Enlace cruzado desde la ficha del vehículo (solo OWNER). Ítem de menú oculto para ADMIN.
**Fuera de alcance:** crear/editar intervenciones desde el módulo (sigue en §6.5),
gastos operativos, renovaciones SOAT/tecno, export Excel/PDF.
**Entregable:** módulo de consulta del historial de taller por vehículo.
**Criterios de aceptación:** como OWNER, abrir BCP-242 muestra sus mantenimientos y
novedades mecánicas en orden; buscar "batería" deja solo esas entradas; como ADMIN
el módulo no aparece y `/hoja-de-vida` da "no encontrado". Sin migración de base de datos.

### P9 — Semáforo de cuota semana a semana + aprobación de descuentos · 2–3 días — ✅ HECHO (7-sep-2026)

**Objetivo:** que los 3 roles vean con claridad la cuota semana a semana, y que ningún
descuento a la cuota ocurra sin el visto bueno del dueño.
**Alcance (§6.17 + §6.18):**
- Rework de `lib/services/cuota-status.ts`: devuelve todas las semanas desde el ancla,
  cada una con descuentos (aplicados y en trámite), pagado, saldo y estado. Deuda =
  semanas pasadas completas + semana en curso fraccional (`cuota÷7` por día).
- `components/pagos/HistorialCuotas.tsx` (compartido) + rediseño de `CuotaSemaforo`
  (encabezado con semana actual + día de pago + tira de días) + `/pagos` + `/reports/semanas`.
- Flujo de aprobación: `ApprovalStatus` en `Transaction`, `ChargeAdjustmentKind` +
  `transactionId` en `ChargeAdjustment` (migración `aprobaciones_y_origen_ajustes`).
  `lib/services/approvals.ts`, `/aprobaciones` (bandeja), `POST
  /api/transactions/[id]/approval`, acciones RBAC `approvals:read` / `approvals:decide`.
- Regla: todo repuesto/reparación se registra como Mantenimiento → hoja de vida.
- Script `npm run backfill:ajustes` (origen de los `ChargeAdjustment` viejos).
**Fuera de alcance (P10):** rol `MECANICO` + vista de hojas de vida de toda la flota
para un mecánico externo (la data ya queda lista: todo repuesto es un `Maintenance`).
**Criterios de aceptación:** la ADMIN registra un repuesto de $40.000 con "descontar de
la cuota" → queda pendiente, la cartera no cambia; el OWNER lo aprueba en `/aprobaciones`
→ la cuota de esa semana baja $40.000 y el historial del conductor lista el descuento;
al rechazarlo, la cuota no se toca. El semáforo muestra la semana actual y el día de pago.

### P10 — Perfil de mecánico (portal del taller) · 2–3 días — ✅ HECHO (8-sep-2026)

**Objetivo:** que el mecánico de confianza registre lo que le hace a los carros y atienda
las novedades, sin ver nada de finanzas.
**Alcance (§6.19):** rol `MECANICO` + login por código (`User.accessCode`, provider
`mechanic-code`); portal `/taller` (inbox de novedades · hojas de vida de toda la flota ·
registrar trabajo con factura y fotos); diagnóstico + cita en el taller sobre una novedad
(`Novedad.mechanicNotes` / `appointmentAt`, estado `AGENDADA`, aviso al conductor y al
OWNER); el mecánico recibe aviso de toda novedad; `/mecanico` (solo OWNER) genera/regenera
el código. Migración `perfil_mecanico`. Servicios `lib/services/taller.ts`,
`setAppointment` en `novedades.ts`, `notifyCitaTaller` en `notify.ts`.
**Fuera de alcance (P11):** centro de notificaciones unificado + WhatsApp.
**Criterios de aceptación:** el mecánico entra con su código a `/taller`; registra un
trabajo con factura + 2 fotos → aparece en `/taller/carros/<placa>` y en la hoja de vida
del OWNER, sin tocar cuotas; un conductor reporta una novedad → le llega aviso al mecánico;
el mecánico agenda una cita → le llega aviso al conductor y al OWNER. `/pagos` le responde
redirect a `/taller`.

### P11 — Notificaciones + WhatsApp + estados de SOAT/tecno · ~1.5 días — ✅ HECHO (8-sep-2026)

**Objetivo:** que los 4 roles tengan una página de avisos con contador, que todo aviso de
owner/admin llegue además a un grupo de WhatsApp existente, y que SOAT/tecno muestren estado
explícito. Spec detallado en `SPEC-P11.md`. **Sin migración.**
**Alcance:** (A) páginas `/portal/avisos` y `/taller/avisos` + contador en `PortalNav` /
`TallerNav`; `novedad.updated` avisa al conductor (solo in-app). (B) `notify-external.ts`
reescrito para Green-API (envío a un grupo, no a números — Meta no envía a grupos); env vars
`GREENAPI_*` + `NOTIFY_WHATSAPP_EVENTS`; evento `gasto.aprobado`; `POST /api/notificaciones/test`
+ botón "Probar WhatsApp"; `npm run whatsapp:grupos`. (C) `estadoVencimiento()` en
`domain/date.ts` + `EstadoDocBadge` en `/vehicles` y la ficha.
**Config:** solo variables de entorno. El alta de Green-API (cuenta gratis + QR con el número
del dueño + `chatId` del grupo) la hace el dueño; guía en `.env.example`.
**Criterios de aceptación:** cada rol ve su página de avisos con el contador; al registrar un
pago llega al grupo con formato legible y queda in-app; cualquier gasto que quede aprobado
llega al grupo; SOAT vencido → badge rojo "Vencido" en el listado y la ficha.

### Backlog / Fase futura

- **Preferencias de notificación por usuario** + campana desplegable + push web/PWA (P11 dejó
  fuera esto a propósito: config global por env vars, sin matriz por persona)
- Exportación de reportes a Excel y PDF
- Integración RUNT (consulta por placa: SOAT, tecno, estado, multas)
- OCR de facturas (autocompletar `Document` desde la imagen)
- PWA / notificaciones push en el celular
- App específica para el conductor (si crece el alcance del rol)
- Multi-negocio / más flotas
- Conciliación bancaria automática (Nequi/Bancolombia)
- Proyecciones financieras

---

## 8. Requisitos no funcionales

- **Mobile-first.** Sara y los conductores usan el celular en campo. Todas las vistas de captura optimizadas para pulgar; subida de fotos tolerante a mala conexión.
- **Idioma:** español (Colombia). Moneda `formatCurrency` (COP, sin decimales). Fechas `formatDate` / `formatDateShort` con TZ `America/Bogota`.
- **Rendimiento:** dashboard < 1s con los datos reales; listas paginadas (100–200 filas máx por página).
- **Accesibilidad:** contraste AA, navegación por teclado, labels en formularios.
- **Seguridad:** contraseñas con `bcrypt`; rate limiting en login y recuperación; `assertCan` en cada endpoint; sin datos sensibles en logs; archivos servidos con URL firmada de expiración corta; `.env` fuera de git.
- **Respaldos:** Postgres con backups automáticos del proveedor (Neon); R2 con versionado. Export manual del `Carros.xlsx` guardado como respaldo histórico.
- **Auditoría:** `AuditLog` en toda mutación de plata, personas y estados.
- **Observabilidad:** logs estructurados; página de error amigable; captura de errores (Sentry — backlog).
- **Calidad:** `npm run lint` y `npm run build` verdes en cada PR; sin `any`; sin `console.log`; commits en español imperativo; PRs desde ramas `feat/*` o `fix/*`, nunca directo a `main`.

---

## 9. Infraestructura y variables de entorno

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Postgres — pooler modo transacción (Supabase, :6543) |
| `DIRECT_URL` | Postgres — pooler modo sesión (:5432), para migraciones |
| `SUPABASE_URL` / `SUPABASE_SECRET_KEY` / `SUPABASE_STORAGE_BUCKET` | Storage + Realtime |
| `STORAGE_DRIVER` | `supabase` \| `local` |
| `NEXTAUTH_SECRET` / `NEXTAUTH_URL` | NextAuth |
| `RESEND_API_KEY` / `MAIL_FROM` | email (fase 7) |
| `WHATSAPP_API_URL` / `WHATSAPP_API_TOKEN` | canal WhatsApp (fase 7) |
| `OWNER_EMAIL` / `OWNER_PASSWORD` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | usuarios sembrados |

Plantilla en `.env.example`. Validación en `src/lib/env.ts` al arrancar.

Deploy: **Vercel** (app) + **Supabase** (Postgres + Storage + Realtime) + **Resend** (email).
Proyecto Supabase: `flotamanager` (org `sinhumo`, región us-east-1). Alternativa self-host: Railway o VPS.

---

## 10. Decisiones pendientes (bloquean P1)

1. **Conductores actuales** por placa + **cuota semanal y fee de administración** hoy (la tabla de 1.x es de sept 2025).
2. **BPN-190 (POLO):** ¿tiene conductor y cuota, o está parado?
3. **Datos sep 2025 – feb 2026:** ¿existen en WhatsApp / historial Nequi / otra hoja, o se asume el hueco?
4. **Contratos:** ¿ya están escaneados (PDF/foto) para cargar, o hay que digitalizarlos?
5. **Notificaciones al owner:** ¿email, WhatsApp, o ambos? ¿Hay acceso a WhatsApp Business API?
6. **Hosting:** ¿Vercel + Neon + R2, o todo en Railway/VPS?
7. **ADMIN y finanzas globales:** ¿ve todos los reportes financieros (asumido: sí) o se restringe?
8. **`paymentWeekday`:** confirmar el día de pago esperado por conductor (para las alertas de mora).
9. **Ajuste automático de cuota:** cuando se marca un día `NOT_WORKED`/`WORKSHOP`, ¿la app crea el `ChargeAdjustment` automáticamente (proporcional) o solo lo sugiere para que el Admin lo confirme?

---

## 11. Artefactos de entrada (checklist de recolección)

- [x] `Carros.xlsx` — analizado, reconcilia a $43.555.700
- [x] ~38 imágenes en `HdvCarros/<placa>/<mes>/` — clasificadas (comprobantes / facturas / diagnóstico)
- [x] SPEC v1–v3 — archivados como referencia
- [ ] **Exports de WhatsApp** (`_chat.txt` + media) en `HdvCarros/whatsapp/<chat>/` — *pendiente del dueño*
- [ ] Confirmación de conductores + cuotas vigentes — *pendiente del dueño*
- [ ] Contratos escaneados (PDF/imagen) — *pendiente del dueño*
- [ ] Fechas reales de SOAT / tecnomecánica por vehículo — *pendiente del dueño*
- [ ] Datos del período sep 2025 – feb 2026 (si existen) — *pendiente del dueño*

---

## 12. Definition of Done (por PR)

- [ ] Sin `console.log`, sin `any`
- [ ] Formularios validan requeridos (Zod) y muestran error al usuario
- [ ] Montos con `formatCurrency`, fechas con `formatDate`
- [ ] Lógica en `lib/`, no en páginas
- [ ] Autorización vía `assertCan`
- [ ] Mutación relevante escribe `AuditLog`
- [ ] Se ve bien en móvil
- [ ] `npm run lint` y `npm run build` verdes
- [ ] Sin archivos `.env` ni binarios de datos en el commit
- [ ] PR desde rama `feat/*` o `fix/*`, mensaje en español imperativo
