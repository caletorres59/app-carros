# HANDOFF — FlotaManager

**Última sesión: 8 sep 2026** · rama `feat/v4-fundacion` · Claude Code

Estado: **P0 … P11 hechos** (+ imports WhatsApp y Desfases).
Falta **el deploy a Vercel** (PR #1 abierto) y que Cale complete el alta de Green-API
para activar WhatsApp. `build` · `lint` · `tsc` verdes.

## 🔔 P11 — Notificaciones + WhatsApp + estados de SOAT/tecno (HECHO, 8-sep)

Spec: `SPEC-P11.md`. Sin migración (no toca el schema).

- **Parte A — avisos in-app para los 4 roles.** `src/lib/services/notifications.ts` ya
  servía para cualquier `userId`. Nuevas páginas `src/app/portal/avisos/page.tsx` (DRIVER)
  y `src/app/taller/avisos/page.tsx` (MECANICO), ambas reusan `NotificationsList`
  (`canSweep={false}`). `PortalNav` / `TallerNav` reciben `unread` y muestran pestaña
  "Avisos" con contador; los layouts calculan `countUnread(session.user.id)`.
  `NotificationsList` tiene iconos/colores para los tipos nuevos.
  - **`novedad.updated`**: `updateStatus` en `novedades.ts` avisa al user del conductor
    cuando cambia el estado de su novedad — **solo in-app** (no al grupo).
- **Parte B — empuje a un grupo de WhatsApp (Green-API).**
  - `src/lib/notify-external.ts` reescrito: fuera el adaptador de Meta (no envía a grupos)
    y los teléfonos por rol. Nuevo `sendWhatsAppGroup(text)` → 1 POST a
    `api.green-api.com/waInstance{ID}/sendMessage/{TOKEN}` con `chatId` del grupo.
    `whatsAppConfigured()`, `formatWhatsAppText(aviso)` (emoji por tipo + título + link).
    `sendExternalAviso` empuja al grupo los tipos de `NOTIFY_WHATSAPP_EVENTS` (o el set
    por defecto de owner/admin). Email (Resend) intacto.
  - **Nuevas env vars** (`src/lib/env.ts`, `.env.example`): `GREENAPI_ID_INSTANCE`,
    `GREENAPI_API_TOKEN`, `GREENAPI_GROUP_CHAT_ID`, `NOTIFY_WHATSAPP_EVENTS` (opc).
    Se dejaron de leer `WHATSAPP_API_URL/TOKEN`, `OWNER_PHONE`, `ADMIN_PHONE`.
  - **Evento `gasto.aprobado`**: `notifyGastoAprobado` en `notify.ts`, llamado desde
    `approvals.ts` (`decideApproval` → approve) y `transactions.ts` (`createTransaction`
    cuando un EXPENSE/MAINTENANCE entra `approvalStatus APPROVED`). Va a owner/admin + grupo.
  - **Prueba**: `POST /api/notificaciones/test` (OWNER/ADMIN, acción `charges:manage`) +
    botón "Probar WhatsApp" en `/notificaciones`. Sin config → responde `configured:false`.
  - **Script** `npm run whatsapp:grupos` (`prisma/whatsapp-listar-grupos.ts`) lista los
    grupos de la instancia con su `chatId`.
  - **Pendiente de Cale**: crear cuenta Green-API (plan Developer gratis), vincular su
    número **+57 323 530 8893** por QR, correr `npm run whatsapp:grupos`, poner las 3
    vars en `.env.local` (y Vercel). Guía en `.env.example`.
- **Parte C — estado de SOAT/tecno.** `estadoVencimiento(expiry)` en `src/domain/date.ts`
  (`VIGENTE` / `POR_VENCER` ≤30d / `VENCIDO` / `SIN_DATO`), `ESTADO_VENCIMIENTO_LABEL` en
  `labels.ts`, componente `src/components/vehicles/EstadoDocBadge.tsx` (`EstadoDocBadge`
  pill + `EstadoDocRow` con variantes `card` / `full`). Se muestra en `/vehicles` (tarjetas)
  y `/vehicles/[plate]` (reemplaza el viejo `DocAlert`). `listVehicles` ahora incluye
  `vehicleDocuments` y expone `soatExpiry` / `tecnoExpiry`.
- **Verificado**: `build`/`lint`/`tsc` verdes; smoke-test de servicios 13/13 ✅ (helper de
  estado, avisos in-app DRIVER/MECANICO, `countUnread`/`markAllRead`, `gasto.aprobado` a
  owner/admin, `formatWhatsAppText`); revisión visual OWNER/ADMIN de `/vehicles`,
  `/vehicles/[plate]`, `/notificaciones` (botón "Probar WhatsApp" → "no configurado").
  Datos de prueba borrados. **Falta revisión visual con login DRIVER/MECANICO** (igual que
  P9/P10, queda para Cale con `npm run dev`).

## 🔧 P10 — Perfil de mecánico / portal del taller (HECHO, 8-sep)

- **Migración `perfil_mecanico`** (aplicada a la BD de Supabase compartida): `Role +
  MECANICO`, `NovedadStatus + AGENDADA`, `User.accessCode`, `Novedad.mechanicNotes /
  appointmentAt / appointmentNote / appointmentSetById`.
- **Login por código**: provider `mechanic-code` en `src/lib/auth.ts` (busca
  `User.accessCode` + role MECANICO). Tercer tab "Mecánico" en `/login`. `src/proxy.ts`
  restringe MECANICO a `/taller/*` (patrón del conductor). Un solo usuario MECANICO
  (`mecanico@flota.local`), lo crea el seed e imprime el código. **Código actual: `LLKEET`**
  (regenerable en `/mecanico`).
- **RBAC** (`src/lib/auth/policy.ts`): `taller:read` (MECANICO), `maintenance:register`
  (MECANICO+OWNER+ADMIN), `novedades:appointment` (id.), `mecanico:manage` (solo OWNER,
  en `OWNER_ONLY`). MECANICO también tiene `vehicleHistory:read` y `vehicles:read`.
- **Portal `/taller`** (`src/app/taller/`, layout propio + `TallerNav`): inbox de todas
  las novedades · `/taller/carros` + `/taller/carros/[plate]` (reusan `getVehicleHistory`
  + `VehicleHistoryTimeline`) · `/taller/registrar` (`WorkshopVisitForm`) ·
  `/taller/novedad/[id]` (`NovedadTallerPanel`: diagnóstico + agendar cita + cerrar).
- **`src/lib/services/taller.ts`**: `registerWorkshopVisit` → `Transaction` (MAINTENANCE,
  `approvalStatus APPROVED`, `source 'mecanico'`) + `Maintenance` + `Document` factura
  (`VENDOR_INVOICE`) y fotos (`DIAGNOSTIC_PHOTO`) vía `DocumentLink`; actualiza
  `currentKm`; si viene `novedadId` la deja RESUELTA. **Entra directo, no toca cuotas.**
  `getMecanicoAccess` / `regenerateMecanicoCode`. `listTallerNovedades`.
- **`setAppointment`** en `src/lib/services/novedades.ts` → estado `AGENDADA` +
  `notifyCitaTaller` (avisa al user del conductor y a los OWNER). `PATCH
  /api/novedades/[id]/cita`.
- **`src/lib/notify.ts`**: `notifyUsers` helper; `notifyNovedadCreated` ahora también
  avisa a los MECANICO; `notifyCitaTaller` nuevo. La cita se ve en `/novedades/[id]`
  (owner/admin) y `/portal/[id]` (conductor).
- **`getVehicleHistory`**: el evento `maint` pasa de `docId` a `docs[]` (factura + fotos);
  `VehicleHistoryTimeline` muestra la galería.
- **`/mecanico`** (solo OWNER, ítem `ownerOnly` en `Sidebar`): `AccessCodeCard` muestra el
  código y lo regenera. `uploadFiles` (`src/lib/upload.ts`) ahora acepta `FormData`, un
  `field` custom y `optional`.
- **Seed** crea el MECANICO; `.env.example` tiene `MECANICO_ACCESS_CODE` (opcional).
- Verificado: smoke-test de servicios (11/11 ✅) + checks HTTP del portal (`/taller`,
  `/taller/carros`, `/taller/registrar` 200; `/pagos` → redirect a `/taller`). Datos de
  prueba borrados, código restaurado a `LLKEET`.
- **Sigue P11**: centro de notificaciones para los 3 roles + WhatsApp. Las filas
  `Notification` y `src/lib/notify-external.ts` ya quedan pobladas/enganchadas.

## 📊 P9 — Semáforo de cuota semana a semana + aprobación de descuentos (HECHO, 7-sep)

- **Migración `aprobaciones_y_origen_ajustes`** (ya aplicada a la BD de Supabase
  compartida; prod la hereda, el build no corre migraciones):
  - `Transaction.approvalStatus` (`APPROVED` default | `PENDING` | `REJECTED`) +
    `approvedById` / `approvedAt` / `rejectionReason`.
  - `ChargeAdjustment.kind` (`DIA_NO_TRABAJADO | GASTO | MANTENIMIENTO | MANUAL`) +
    `transactionId` (FK). Reemplazan el hack de `[tx:<id>]` en el texto.
- **`src/lib/services/cuota-status.ts` reescrito**: `getCuotaStatus` devuelve **todas**
  las semanas desde el ancla (último pago), cada una con `descuentos[]` (concepto +
  monto), `descuentoPendiente` (transacciones sin aprobar), `pagado`, `saldo`,
  `estadoSemana`. Deuda = semanas pasadas completas + semana en curso `saldo×min(d,7)/7`.
  Expone `semanas`, `numeroSemanaActual`, `diaPagoLabel`, `descuentoPendienteTotal`.
- **Flujo de aprobación** (`src/lib/services/approvals.ts`): si la ADMIN registra un
  gasto/mantenimiento con "descontar de la cuota" → `PENDING`, sin `ChargeAdjustment`,
  aviso al OWNER. `decideApproval(txId, 'approve'|'reject', actorId, reason?)`:
  aprobar crea el ajuste en la `WeeklyCharge` de la semana del gasto; rechazar deja la
  tx en el libro sin tocar la cuota. Si el que registra es OWNER, entra directo.
  - `POST /api/transactions/[id]/approval` · acciones RBAC `approvals:read` (OWNER+ADMIN)
    y `approvals:decide` (solo OWNER, en `OWNER_ONLY`).
  - `/aprobaciones` (`src/components/aprobaciones/ApprovalList.tsx`): factura con URL
    firmada + botones Aprobar/Rechazar (solo OWNER). Badge en el sidebar + alerta en
    el dashboard (`getDashboard(userId, role)` → alerta `tipo:'aprobacion'`).
- **`createTransaction` ahora recibe `createdByRole`** (ajustado el único caller,
  `src/app/api/transactions/route.ts`).
- **UI**: `src/components/pagos/HistorialCuotas.tsx` (compartido, `modo: 'bruto'|'neto'`),
  `CuotaSemaforo` rediseñado (encabezado semana actual + día de pago + tira L-M-M-J-V-S-D),
  `CarteraTable` (chip "en descuentos por aprobar" + historial), `ReporteSemanalTable`
  y el CSV muestran los descuentos por celda.
- **`worked-days.ts`**: el descuento por días no trabajados ahora lleva
  `kind: 'DIA_NO_TRABAJADO'`; la idempotencia y `getOperationReport` filtran por `kind`.
- **Script** `npm run backfill:ajustes` (llena `kind`/`transactionId` de ajustes viejos;
  la BD tenía 0 ajustes, no hizo falta correrlo). `npm run charges:generate --
  --from-last-payment` corrido (3 semanas nuevas).
- Verificado con smoke-test de servicios (13 asserts ✅): PENDING sin tocar cartera →
  aprobar baja la cuota y deja el `Maintenance` en la hoja de vida → rechazar no toca
  nada → OWNER directo aplica. Datos de prueba borrados.
- **Pendiente P10:** rol `MECANICO` + hojas de vida de toda la flota. Ver SPEC §6.17/§6.18/P9.

## 🚗 P8 — Hoja de vida del vehículo (HECHO, 31-ago) — solo OWNER

- Ruta `/hoja-de-vida` (grilla de carros) + `/hoja-de-vida/[plate]` (línea de tiempo).
  **Exclusivo del dueño**: nueva acción RBAC `vehicleHistory:read` en
  `src/lib/auth/policy.ts` (primer permiso solo-OWNER; ver set `OWNER_ONLY`).
  Las páginas hacen `notFound()` si el rol no lo tiene (patrón de
  `vehicles/[plate]/edit`); el ítem del menú no aparece para ADMIN (`ownerOnly`
  en `Sidebar.tsx`).
- `src/lib/services/vehicle-history.ts` → `getVehicleHistory(plate)`: fusiona
  `Maintenance` (con la factura ligada vía `transaction.documentLinks`) + `Novedad`
  de categoría `MECANICO`/`ACCIDENTE`, ordenado por fecha desc. **Sin cambios de schema.**
- `src/components/vehicle-history/VehicleHistoryTimeline.tsx` (`'use client'`):
  buscador de texto (`normalizeText` nuevo en `lib/utils.ts`, insensible a acentos)
  + chips por categoría con conteo; filtro 100% en el cliente (volumen chico).
- Enlace "Hoja de vida" en la ficha del vehículo, solo si `session.user.role === 'OWNER'`.
- **Solo lectura**: las intervenciones se siguen creando en *Nueva transacción →
  Mantenimiento*. Ver SPEC §6.16 / P8.

## 🔔 P7 — Alertas legales + Notificaciones (HECHO, 30-ago)

- **Motor** `src/lib/services/alerts.ts` → `runAlertSweep()`:
  - `doc.expiring`: recorre `VehicleDocument` con `expiryDate`; avisa a 30 / 15 / 7
    días y "vencido". Ignora vencimientos de hace > 120 días (datos viejos del seed).
  - `payment.overdue`: `getCarteraSemanal()` → cuotas de la semana en curso con
    `falta > 0` y ≥ 2 días de atraso.
  - Los avisos son `Notification` in-app para OWNER/ADMIN, **idempotentes** por
    `payload.dedupeKey` (`<vehicleDocId>:<umbral>` o `<weeklyChargeId>`).
    `notifyOwnerAdminOnce()` en `src/lib/notify.ts`.
- **Disparo**: `GET`/`POST /api/alerts/sweep` — cron manda
  `Authorization: Bearer $CRON_SECRET`; sin sesión y sin secreto → 401. Con sesión
  OWNER/ADMIN también corre. `vercel.json` tiene el cron diario (12:00 UTC = 7am
  Pereira). `npm run alertas:generate` lo corre local. Botón **"Revisar
  vencimientos"** en `/notificaciones` (solo OWNER/ADMIN).
- **Canal externo** `src/lib/notify-external.ts`: si `RESEND_API_KEY`+`MAIL_FROM`
  o `WHATSAPP_API_URL`+`WHATSAPP_API_TOKEN` están seteadas, además despacha
  email / WhatsApp a owner/admin. Sin config → no-op silencioso (Fase A). Nuevas
  vars en `.env.example`: `CRON_SECRET`, `RESEND_API_KEY`, `MAIL_FROM`,
  `WHATSAPP_API_URL/TOKEN`, `OWNER_PHONE`, `ADMIN_PHONE`.
- `/notificaciones`: iconos por tipo, botón de barrido. Sidebar "Avisos" = la campana.
- **Probado (30-ago)**: subí el SOAT de BOV-856 a 20 días → `npm run alertas:generate`
  creó "SOAT de BOV-856 vence en 20 días" + apareció en el dashboard. Re-correr = 0
  nuevos (idempotente). Datos de prueba revertidos (SOAT BOV-856 a 2026-05-04, avisos
  borrados). **Al volver, correr el botón "Revisar vencimientos" para poblar los avisos reales.**

## ⏭️ Deploy (lo único que falta)

1. `git push -u origin feat/v4-fundacion` + PR a `main`.
2. Vercel: importar el repo, setear TODAS las vars de `.env.local` + `CRON_SECRET`
   (`openssl rand -hex 32`). `NEXTAUTH_URL` = el dominio de Vercel.
3. El cron de `vercel.json` corre solo una vez desplegado.
4. Opcional: setear `RESEND_API_KEY`+`MAIL_FROM` para que los avisos salgan por email.

## 📊 P6 — Días trabajados + Reportes (HECHO, 30-ago)

- **Paso 1 (commit `175d991`)**: `/worked-days` — matriz mensual (carros × días,
  4 estados + nota), badge en el menú con los carros sin marcar hoy, y panel
  "aplicar descuento" que crea un `ChargeAdjustment` = −(cuota ÷ 6 × días no
  trabajados) sobre la `WeeklyCharge` de esa semana. Probado en el navegador: OK
  (BYK-745 bajó de $270k a $225k al descontar 1 día). Servicio
  `src/lib/services/worked-days.ts`, `workedDays:write` en policy.
- **Pasos 2–8 (commit `dc1ab90`)**: `/reports` rediseñado como hub. 6 reportes
  nuevos: `/reports/{cartera,mantenimiento,novedades,legal,operacion,conductores}`
  (+ `/global` que ya existía). Servicios: `reports.ts` (funciones nuevas) y
  `reports-cartera.ts`. Charts: `src/components/reports/MiniCharts.tsx`.
- **Cierre P6 (30-ago)**: smoke-test visual de las 7 páginas de reportes + matriz
  con los 3 roles. Dos fixes:
  - Las gráficas de Recharts no pintaban en el primer render (bug de animación de
    Recharts 3 + React 19 StrictMode: los `<Bar>`/`<Line>`/`<Pie>` quedan en 0 hasta
    un resize/scroll). Solución: `isAnimationActive={false}` en todas las series de
    `MiniCharts.tsx`, `GlobalCharts.tsx`, `ReportsCharts.tsx`.
  - "Quitar la marca" en la matriz de días **borra** la fila `WorkedDay`
    (`DELETE /api/worked-days` → `deleteWorkedDay`) en vez de mandar `status:'WORKED'`.
  - Datos de prueba de la matriz ya borrados. `reports/operacion` y varios reportes
    sólo muestran carros con datos (p.ej. sólo CVD-343 tiene días marcados).

## 🗂️ P5 — Documentos + facturas + contratos (HECHO, 30-ago)

- **Migración** `Document.deletedAt` (soft-delete; el archivo en Storage se conserva).
- **`/documentos`**: biblioteca con miniaturas + filtros (tipo/carro/mes/"facturas
  sueltas"). `/documentos/nuevo` (subir + clasificar + asociar). `/documentos/[id]`
  (visor imagen/PDF en iframe, transacciones ligadas, editar, archivar).
- **Facturas**: desde `/documentos/[id]` de una `VENDOR_INVOICE` se pueden ligar
  gastos sin factura del carro y **partir la factura en líneas** ("agregar línea
  de gasto" → crea `Transaction EXPENSE/MAINTENANCE` + `DocumentLink`).
- En la lista de transacciones y la ficha del vehículo cada gasto muestra
  "factura" (link) o "Sin factura — adjuntar" (a `/documentos/nuevo?linkTx=`).
- **Contratos**: sección en `/drivers/[id]` + `/drivers/[id]/contrato/nuevo`
  (`ContractForm`: fechas, tarifa, depósito, notas, PDF firmado). `/contratos`
  lista con filtro y badge "sin PDF". Alerta del dashboard → `/contratos`.
- Servicios: `src/lib/services/{documents,contracts}.ts`. RBAC:
  `documents:read/write`, `contracts:read/manage`. `GET /api/drivers` nuevo.

**Prueba end-to-end en navegador con los 3 roles (30-ago):**
- **OWNER**: `/documentos` (grilla + visor imagen/PDF), subir factura, partir en
  línea de gasto, cargar contrato con PDF → OK.
- **ADMIN**: ve `/documentos` y `/contratos`; el dashboard NO muestra "Ingresos"
  (solo OWNER) → OK. Las alertas de SOAT/tecno reales aparecen.
- **DRIVER** (`profe@flota.local`): entra a `/portal` (novedades); navegar a
  `/documentos`, `/pagos`, `/contratos` lo redirige a `/portal` → OK.

Plan detallado: `~/.claude/plans/snuggly-purring-turtle.md`.

---

## 🔧 P4 — Pagos, cartera, cargos semanales y dashboard (HECHO, 30-ago)

Verificado end-to-end en el navegador como OWNER: registrar pago → cuota saldada
→ aparece en historial + genera aviso; ajuste (día no trabajado) → baja el
`amountDue`; dashboard con feed en vivo (polling 20s) y alertas.

**Comandos nuevos:**
- `npm run cuotas:reales` — aplica las cuotas confirmadas a las asignaciones
  vigentes (NO re-precia el histórico).
- `npm run import:whatsapp:ivantorres` — gastos de taller (vinotinto ÷2, azul completo).
- `npm run docs:legales` — fechas SOAT/tecno de los 4 carros (del chat Carros bogota).
- `npm run charges:generate` — genera la cuota de la **semana en curso** (no
  backfillea el histórico; `-- --weeks-back=N` para semanas recientes).
- `npm run p4:corregir` — script puntual de la corrección del 30-ago (ya corrido).

**Corrección 30-ago (Cale: "solo lo real que hay en los archivos, nada inflado"):**
- Se borraron las ~196 WeeklyCharge del backfill histórico. Quedan solo las 113
  que vienen de los imports (con pago) + la semana en curso. **Cartera real ≈
  $3.847.000** (PENDING+PARTIAL) — son pagos provisionales de WhatsApp por debajo
  de la cuota; se cierran cuando Cale confirme los montos reales.
- BYK-745: cuotas históricas a base **$255.000** (era $255k y subió a $270k; la
  nueva rige de aquí en adelante).
- Ivan Torres 24 y 26-ago → **BOV-856 (Symbol azul)**, monto completo (no sociedad).
  El 26-ago = $400.000. El 24-ago sigue `MONTO PENDIENTE`.
- Fechas SOAT/tecno reales aplicadas a los 4 carros.

**Pendiente de Cale (revisar en la app):**
- Montos `MONTO PENDIENTE` del chat Ivan Torres (BCP-242 19-jun, BOV-856 24-ago)
  → completar contra los PDF "Cuenta Renault symbol …".
- Confirmar los montos provisionales de los pagos de WhatsApp (las semanas PARTIAL).
- Nombres reales de los 4 conductores (siguen como "Conductor ALIAS").
- Fecha exacta en que BYK-745 subió a $270k (hoy la asignación vigente ya está a
  $270k; si querés partir la historia con esa fecha, decímela).

### Paso 0 — Datos (HECHO, 30-ago)
- **Cuotas reales confirmadas por Cale** (`npm run cuotas:reales`): `weeklyRate` =
  lo que le LLEGA a Cale. VINOTINTO/BCP-242 $240.000; AZUL/PROFE/RAUL $270.000
  (bruta $330.000 − $60.000 que Sara descuenta siempre antes de consignar; el
  registro de $270k ES la semana saldada, no parcial). `adminFee` = $60.000
  informativo. BYK-745 subió de $255k→$270k → sus 23 cuotas semanales recalculadas
  (varias semanas quedaron PARTIAL por $15k — **revisar con Cale** si históricamente
  BYK-745 sí era $255k). Seed actualizado.
- **Chat "Ivan Torres"** (mecánico del Symbol/BCP-242) cargado
  (`npm run import:whatsapp:ivantorres`): 5 gastos de taller abr–ago 2026, todos
  ÷2 sociedad. Con monto: 23-abr $130k (bujías/filtros), 1-jul $180k (culata/válvulas),
  26-ago $200k. **MONTO PENDIENTE** (amount 0, Cale completa contra los PDF):
  19-jun (abono reparación motor) y 24-ago ("Cuenta Renault symbol Agosto 24").
  ⚠ verificar que el gasto del 26-ago sea del Symbol y no de otro carro.
- `SUM(amount) WHERE source='import:whatsapp'` = **$5.676.500** (era $5.166.500).

### Pasos 1–7 (HECHOS)
1. **Motor de cargos** — `src/lib/services/charges.ts` (`generateWeeklyCharges`
   — solo semana en curso por defecto —, `addChargeAdjustment`, `recalcWeeklyCharge`).
   API `POST /api/charges/generate` y `POST /api/charges/[id]/adjustments`.
   117 WeeklyCharge (113 de imports + 4 de la semana en curso).
2. **Registrar pago** — `src/lib/services/payments.ts` (`createPayment` con
   comprobante → `Document PAYMENT_RECEIPT`), `/pagos/nuevo` + `PagoForm`
   (prellenado con lo que falta de la semana). `src/lib/upload.ts` compartido.
3. **Cartera semanal** — `/pagos` (tab Cartera): semáforo por carro, selector de
   semana, "quién no ha pagado", ajustes inline. `/pagos/historial` con filtros.
4. **Gasto/mantenimiento con factura** — `TransactionForm` sube factura
   (`Document VENDOR_INVOICE`) + taller / próximo servicio. Lista marca "Sin
   factura" (solo `source='manual'`).
5. **Dashboard OWNER** — `src/lib/services/feed.ts` + `LiveFeed` (polling 20s),
   alertas (SOAT/tecno, mora, gastos sin factura, contratos sin doc), ingresos
   mes vs mes anterior, ingresos por carro.
6. **Avisos in-app** — `Notification` para OWNER/ADMIN en `payment.received` y
   `novedad.created` (sin email). `/notificaciones` + badge en el sidebar.
   Dashboard ADMIN: accesos rápidos + "mis últimos registros".
7. Cierre: lint/build/tsc verdes, HANDOFF + SPEC actualizados.

---

## ✅ Lo que quedó hecho y verificado

### P0 — Higiene
- `.gitignore`: excluye `prisma/*.db`, `HdvCarros/`, `*.zip`, `storage/` (permite `.env.example`)
- 4 errores de ESLint arreglados en `Sidebar.tsx`
- `SPEC.md` v4 en el repo

### P1 — Fundación de datos (Supabase Postgres)

**Infraestructura creada en Supabase** (yo la configuré por el navegador, sesión de Cale):
- Proyecto **`flotamanager`** — org `sinhumo`, región **us-east-1**, plan Free
- Postgres migrado (1 migración `20260829175721_init`, 17 tablas)
- Bucket de Storage **`flota`** (privado)
- Credenciales en `.env.local` (NO versionado). Plantilla en `.env.example`.
  - Contraseña de la BD: `FlotaMgr2026Kx9qRz7wTn3vBpJ4` (también en `.env.local`)

**Datos cargados:**
| | cantidad |
|---|---|
| Usuarios | 6 (OWNER Carlos, ADMIN Sara, 4 DRIVER por alias) |
| Conductores | 4 (por alias: VINOTINTO, AZUL, PROFE, RAUL) |
| Vehículos | 5 (BPN-190/POLO inactivo, sin asignación) |
| Asignaciones vigentes | 4, con cuota **PROVISIONAL** |
| Transacciones (Excel) | 202 → **suma $42.048.500** (era $43.555.700; −$1.507.200 al pasar TODOS los gastos del BCP-242 a la mitad de Cale — sociedad 50/50) |
| Transacciones (WhatsApp) | 34 (CVD-343: 23 · BCP-242: 11) — ver secciones abajo |
| Cuotas semanales | ~119 (Excel + WhatsApp) |
| Mantenimientos | 28 |
| Documentos (Storage) | 38 (comprobantes + facturas + fotos) — 21 ligados a su transacción |
| Días trabajados | 6 (1 del Excel + 5 del WhatsApp CVD-343) |

**Credenciales de prueba** (dev):
- OWNER: `caletorres.eam@gmail.com` / `admin123`
- ADMIN: `sara@flotamanager.com` / `sara123`
- DRIVER: `profe@flota.local` (o `vinotinto@`, `azul@`, `raul@`) / `flota2026`

**Código:**
- Schema v4 completo: `prisma/schema.prisma` (17 modelos, enums en inglés, `@db.Date` para fechas)
- Capa de dominio: `src/domain/` (errors, money, date, labels)
- `src/lib/env.ts`, `src/lib/db.ts` (adapter pg), `src/lib/storage/` (driver supabase + local)
- Auth partida: `src/lib/auth.config.ts` (Edge) + `src/lib/auth.ts` (Node) — 3 roles
- Servicios: `src/lib/services/` (dashboard, vehicles, transactions, reports)
- Importadores: `prisma/import-excel.ts`, `prisma/import-documents.ts`, `prisma/import-whatsapp.ts` (+ parser en `src/lib/importers/whatsapp.ts`)
- 16 pantallas/rutas adaptadas al vocabulario nuevo (`type`→`kind`, conductor vía asignación, etc.)
- Portal del conductor placeholder: `src/app/portal/page.tsx`
- **`build` ✅ · `lint` ✅ (0 errores) · `tsc` ✅**
- Verificado en el navegador logueado: dashboard, transacciones, vehículos, reportes, portal conductor — todo renderiza con datos reales, sin errores en consola.

**Scripts:**
```
npm run seed            # siembra usuarios/vehículos/conductores/asignaciones
npm run import:excel     # importa Carros.xlsx (idempotente; --force para rehacer)
npm run import:docs      # sube imágenes de HdvCarros/ a Storage
npm run import:whatsapp -- --dry-run   # cuando haya archivos en HdvCarros/whatsapp/
npm run db:reset         # migrate reset + seed + import:excel
npm run db:studio
```

---

## ⚠️ Provisional — CONFIRMAR con Carlos

1. **Cuotas semanales** por vehículo (hoy sembradas con datos de sep-2025):
   BCP-242 $300k · BOV-856 $270k (fee 60k) · BYK-745 $255k (fee 55k) · CVD-343 $270k
2. **Nombres reales de los conductores** (hoy "Conductor VINOTINTO", etc.)
3. **Fechas SOAT/tecno** (sembradas del archivo viejo, pueden estar vencidas/erradas)
4. **BPN-190 (POLO):** registrado inactivo. ¿Va a volver a operar?
5. **Hueco sep 2025 – feb 2026:** el Excel no tiene nada ahí. ¿Existe en WhatsApp/Nequi?
6. **Aveo (CVD-343) may–ago 2026 cargado desde WhatsApp** (`npm run import:whatsapp:cvd343`,
   `source='import:whatsapp'`, notas con prefijo `[WhatsApp]`). Los montos de las cuotas
   iban en capturas que no están en el export → lo estimado va marcado `MONTO PROVISIONAL`
   / `MONTO PENDIENTE` en la nota. Confirmar: pagos del 5may, 12may, 7jul; el descuento
   de $35k del 4ago; y pasar 3 facturas sin monto (aceite 4jun, alineación 31jul,
   aceite 24ago). No afecta el criterio de P1 (se filtra por `source='import:excel'`).

7. **Carro rojo (BCP-242) — sociedad 50/50 con Flac/Lucas (Bogotá)**
   (`npm run import:whatsapp:bcp242`). El script:
   - Partió la asignación: $300k hasta 2026-03-14, nueva **$240k** desde 2026-03-15.
   - **Pasó TODOS los gastos del BCP-242 a la mitad de Cale** (sociedad 50/50): 14
     gastos/mantenimientos del Excel divididos por 2 (+ `Maintenance.cost`), salvo
     "día no trabajado" (lucro cesante, no se divide) y la llanta del 24-abr (el
     admin ya la registró a la mitad). Tecno = caso especial ($370k con gaseosa ÷2
     = $185k). Total gastos del carro (parte de Cale): **$1.822.000**. Por esto el
     total del Excel bajó a $42.048.500.
     ⚠️ Asume que la sociedad 50/50 aplica también a 2025 (conductor anterior). Si en
     2025 el carro NO era 50/50, revertir los 12 ajustes de 2025 (buscar nota `½ sociedad`).
   - Recomputó las 4 cuotas semanales de 2026 a base $240.000.
   - Cargó 7 pagos + 4 gastos de may–jul 2026 (`source='import:whatsapp'`, gastos ya a la mitad).
   - Actualizó SOAT BCP-242 → 2026-06-22, TECNO → 2027-04-24.
   - **Pendiente de confirmar:** 6 de los 7 pagos son provisionales (montos netos que
     reportó Flac en cuentas corridas); el reparto de las 2 grúas (¿mitad o ya venían
     partidas?); las semanas sin registro claro del rojo (1jun, 11jun, 25jun–14jul);
     el nombre del conductor real en Bogotá (sigue como alias VINOTINTO).
   - Fechas SOAT/tecno que Flac dio de los otros carros (BOV-856, BYK-745, CVD-343)
     quedaron **sin aplicar** — están en el `--dry-run` del script para revisarlas.

---

## ✅ Feature: Desfases (cartera por carro) — HECHO

Vista nueva `/desfases` (menú lateral, OWNER + ADMIN). Muestra, por carro,
**cuánto se debe** = Σ(`amountDue` − `amountPaid`) sobre las cuotas semanales
PENDING/PARTIAL, + nº de semanas con deuda, movimientos "por confirmar"
(los `[WhatsApp]` provisionales / en $0) y semanas sin registro.
- Servicio: `src/lib/services/desfases.ts` (`getDesfases`, `getVehicleDesfase`).
- Tarjeta de desfase también en el detalle de cada carro y alerta en el dashboard.
- Solo lectura. Editar cuotas / marcar "confirmado" = P3.
- El desfase cuenta **solo las cuotas de la asignación vigente** (el conductor/socio
  actual). La deuda de conductores anteriores no se le carga al actual — p.ej. el
  BCP-242 tuvo $300k/sem en 2025 con otro conductor; eso NO entra en la cartera de
  Lucas (sociedad $240k desde 15-mar-2026).
- Al 29-ago-2026 la flota debe **$2.077.000**: CVD-343 $750.000 · **BCP-242 (Lucas) $668.000**
  · BYK-745 $472.000 · BOV-856 $187.000. Muchas semanas PARTIAL vienen de montos
  provisionales de WhatsApp — el saldo real baja cuando Carlos los confirme.
- Fix colateral: `formatDate`/`formatDateShort` ahora formatean en UTC (las fechas
  del dominio son de calendario) — antes se mostraban un día antes en zona -05.

---

## ⏭️ Lo que sigue (NO hecho — necesita revisión de Cale o insumos)

### Inmediato cuando vuelva Cale
- Revisar la app corriendo (`npm run dev`): login OWNER (todo) · login DRIVER
  `profe@flota.local` / `flota2026` (obliga a cambiar clave → portal de novedades)
- Confirmar los puntos provisionales de arriba (cuotas, montos de WhatsApp, nombres
  de conductores, SOAT/tecno) → ajustar `prisma/seed.ts` y re-`npm run seed`
- Decidir `git push` de la rama + PR (4 commits sin subir)
- P4 (motor de pagos) o deploy a Vercel

### P2 — Arquitectura en capas + RBAC — ✅ HECHO
- `src/lib/auth/policy.ts` (`can` / `assertCan` / `requireSession` / `requireCan`) con
  matriz por rol. Las API routes ya no chequean rol inline.
- `src/lib/validators/` (Zod) para transacciones, vehículos, conductores, novedades.
- `src/lib/audit.ts` (`writeAudit`) — escribe `AuditLog` en transaction.create,
  vehicle.update, novedades y cambio de clave.
- `src/lib/api.ts` (`readJson` / `apiError`); `toErrorResponse` mapea ZodError → 400.
- `middleware.ts` → `proxy.ts`; tooltips de Recharts tipados (sin `any`);
  `env.ts` se importa en `db.ts`; `<ErrorMessage>`; cálculo 30d movido al servicio.

### P3 — Auth 3 roles + Portal del conductor (Novedades) — ✅ HECHO, **sin email**
- **Cambio de clave obligatorio**: `/cambiar-clave` + `api/auth/change-password`;
  el `proxy` obliga a pasar por ahí si `mustChangePassword`. Al cambiarla se cierra
  sesión y se vuelve a entrar (el JWT viejo trae el flag).
- **Cuentas de conductor**: `/drivers` (lista) + `/drivers/[id]` (ficha con "Crear acceso").
  Los 4 conductores ya tienen cuenta del seed (`profe@flota.local`, etc.).
- **Portal**: `/portal` (mis novedades) · `/portal/nueva` (form con fotos, `capture`
  de cámara) · `/portal/[id]`. Layout propio, mobile-first.
- **Bandeja owner/admin**: `/novedades` (filtros por estado) · `/novedades/[id]`
  (fotos con URL firmada + panel para cambiar estado / nota de resolución).
  Badge en el sidebar + alerta en el dashboard con el nº de ABIERTA.
- **Sin email**: `src/lib/notify.ts` deja el enganche; el aviso es el contador in-app.
  Recuperación de clave = el owner la resetea a mano (endpoint futuro).
- Fotos → Supabase Storage bajo `novedades/<userId>/…` (máx 4, 8 MB, solo imágenes).

### P4+ (ver SPEC.md §7)
- Pagos con comprobante + motor de cuotas semanales + editar cuotas / marcar
  "confirmado" un movimiento provisional + dashboard tiempo real (Supabase Realtime)
- Documentos/facturas/contratos UI
- Días trabajados + todos los reportes
- Alertas SOAT/tecno + notificaciones (email/WhatsApp)

---

## Notas técnicas / gotchas

- **Prisma 7**: las URLs NO van en `schema.prisma`. Runtime usa `@prisma/adapter-pg` (`src/lib/db.ts`), migraciones usan `datasource.url = DIRECT_URL` en `prisma.config.ts`.
- **Middleware en Edge**: no puede importar `db`/`pg`. Por eso `auth.config.ts` (sin BD) vs `auth.ts` (con BD). Si tocas auth, respeta esa división.
- **Scripts de prisma/**: corren con `tsx --env-file=.env.local`. Usan `prisma/_client.ts` (conexión por `DIRECT_URL`).
- **`maintCategory`** en el importador clasifica por palabras clave del texto — algunas quedaron aproximadas (ej. una lavada quedó como "Cambio de aceite"). El admin puede corregir.
- El importador de Excel es **idempotente** por `source='import:excel'`. Para rehacer: `npm run import:excel -- --force`.
- `HdvCarros/` y `Carros.xlsx` están gitignored — son la fuente de importación, viven solo local.
