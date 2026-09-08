# SPEC P11 — Notificaciones + WhatsApp

> ✅ **EJECUTADO el 8-sep-2026** en `feat/v4-fundacion`. Ver `HANDOFF.md` §P11 para el detalle
> de lo que quedó. Pendiente: que Cale complete el alta de Green-API para activar el envío real.
>
> Historia: borrador v2 con las respuestas de Cale del 8-sep. Confirmaciones finales:
> "gastos aprobados" = cualquier gasto que quede APPROVED · umbral POR VENCER = 30 días ·
> config solo por env vars.

---

## 1. Objetivo

1. **Página de avisos para los 4 roles** (OWNER, ADMIN, DRIVER, MECANICO), cada una con un
   **indicador de "tienes algo por revisar"** en su navegación.
2. Todo aviso relevante se **empuja además a un grupo de WhatsApp existente** de Cale
   (donde están Cale + Sara/admin).
3. Canal de WhatsApp configurado **solo por variables de entorno** (sin panel en la app).
4. **Parte extra:** SOAT y tecnomecánica muestran un **estado explícito** (VIGENTE / POR VENCER /
   VENCIDO) en la ficha y el listado de vehículos.

### Respuestas de Cale (8-sep)

- **Número para Green-API:** su número personal **+57 323 530 8893** (por ahora).
- **El grupo:** están el admin (Sara) y él → **empujar todo**: pagos entrantes (todos, con
  formato legible) y gastos aprobados, más el resto de avisos de owner/admin.
- **Config:** **solo variables de entorno.** Nada de panel ni tabla en BD.
- **Conductor:** el cambio de estado de su novedad se le avisa **solo in-app**, no al grupo.
- **Extra:** SOAT y tecnomecánica deben tener estados visibles **VENCIDO / VIGENTE / (POR VENCER)**.

---

## 2. Qué ya existe (no se rehace)

| Pieza | Estado |
|---|---|
| Modelo `Notification` (`channel` / `type` / `payload` / `status` / `readAt`) | ✅ |
| `src/lib/notify.ts` — crea filas in-app para OWNER/ADMIN, y DRIVER/MECANICO en algunos casos | ✅ |
| `src/lib/services/notifications.ts` — `listMine` / `countUnread` / `markRead` / `markAllRead` (sirve para **cualquier** `userId`) | ✅ |
| `/notificaciones` + badge "Avisos" en el sidebar (OWNER/ADMIN) | ✅ |
| `src/lib/notify-external.ts` — despacha email (Resend) y WhatsApp (Meta Graph, **por número**) si hay env vars | ⚠️ se cambia el trozo de WhatsApp |
| `src/lib/services/alerts.ts` — barrido de vencimientos SOAT/tecno + mora (P7) | ✅ |
| Cálculo de "días para vencer" (`daysUntil`, `clasificar` en `reports.ts`) | ✅ (se unifica) |
| Página de avisos + contador para DRIVER (`/portal`) y MECANICO (`/taller`) | ❌ no existe |
| Estado VIGENTE/POR VENCER/VENCIDO visible en ficha y listado de vehículos | ❌ hoy solo texto suelto en la ficha |

**Por qué se cambia el WhatsApp:** el adaptador actual habla la API oficial de Meta (Cloud API),
que **no envía a grupos** — solo a números con plantillas. Twilio tampoco. Para postear en un
grupo hace falta un proveedor "no oficial" (protocolo WhatsApp Web multidispositivo).

---

## 3. Parte A — Centro de avisos in-app para los 4 roles

Sin campana desplegable. Solo **una pestaña/enlace "Avisos" con contador** + la lista completa
al entrar (lo que ya hace `NotificationsList`).

### A.1 OWNER / ADMIN
Ya está. Solo añadir icono + color para los tipos que aún no están en `NotificationsList`
(`TYPE_ICON` / `TYPE_TONE`): `cita.taller`, `aprobacion.pendiente`, `aprobacion.resuelta`,
`gasto.aprobado`.

### A.2 DRIVER (`/portal`)
- Nueva pestaña **"Avisos"** en `PortalNav` con contador de no-leídas.
- Página `src/app/portal/avisos/page.tsx` → reusa `NotificationsList` (`canSweep={false}`).
- `PortalLayout` (server component) calcula `countUnread(session.user.id)` y lo baja al nav.

### A.3 MECANICO (`/taller`)
- Nueva pestaña **"Avisos"** en `TallerNav` con contador.
- Página `src/app/taller/avisos/page.tsx` → `NotificationsList` (`canSweep={false}`).
- `TallerLayout` calcula el contador y lo baja al nav.

### A.4 Qué evento ve cada rol in-app y qué se manda al grupo

| Evento (`type`) | OWNER | ADMIN | DRIVER | MECANICO | → grupo WhatsApp |
|---|:--:|:--:|:--:|:--:|:--:|
| `payment.received` | ✅ | ✅ | — | — | **sí** |
| `payment.overdue` (mora) | ✅ | ✅ | — | — | **sí** |
| `gasto.aprobado` / `aprobacion.resuelta` (aprobada) | ✅ | ✅ | — | — | **sí** |
| `aprobacion.pendiente` | ✅ | — | — | — | **sí** |
| `doc.expiring` (SOAT/tecno por vencer o vencido) | ✅ | ✅ | — | — | **sí** |
| `novedad.created` | ✅ | ✅ | — | ✅ | **sí** |
| `cita.taller` | ✅ | — | ✅ (dueño del carro) | — | **sí** |
| `novedad` cambió de estado / resuelta | — | — | ✅ (dueño del carro) | — | **no** (solo in-app) |
| `aprobacion.resuelta` (rechazada) | — | ✅ (quien la pidió) | — | — | no |

Regla simple de implementación: **se empuja al grupo todo aviso dirigido a OWNER/ADMIN**;
los avisos que solo van a DRIVER o MECANICO quedan in-app. Una lista blanca de `type`
en env var (`NOTIFY_WHATSAPP_EVENTS`) permite apagar alguno sin tocar código.

Marcar leído al abrir y "marcar todo leído" ya funcionan.

---

## 4. Parte B — Empuje a un grupo de WhatsApp

### B.1 Proveedor: **GREEN-API**, plan *Developer* (gratis)

- 1 instancia, hasta **3 chats**. Usamos **1**: el grupo de Cale.
- Se vincula el número **+57 323 530 8893** escaneando un QR **una vez** en el panel de
  Green-API (como WhatsApp Web). *(Nota: si algún día WhatsApp bloquea el número por uso de
  API no oficial, se pierde WhatsApp Web en ese teléfono hasta reactivar. Volumen bajo a un
  grupo propio ≈ riesgo bajo, pero conviene tenerlo presente.)*
- Enviar = **1 POST HTTP**:
  `POST https://api.green-api.com/waInstance{idInstance}/sendMessage/{apiToken}`
  body `{ "chatId": "<id-del-grupo>@g.us", "message": "<texto en español>" }`
- El `chatId` del grupo se obtiene una vez desde Green-API (método `getChats` o el webhook) y
  se pega en una env var.

### B.2 Alternativas (si Green-API no cuadra)

| Proveedor | Grupos | Costo | Nota |
|---|:--:|---|---|
| **Green-API Developer** | ✅ | Gratis (3 chats) | recomendado |
| textmebot.com | ✅ | ~€4 pago único | HTTP GET simple |
| CallMeBot (free) | ❌ | Gratis | ya no soporta grupos |
| Twilio / Meta Cloud API | ❌ | — | oficiales, sin grupos |

### B.3 Cambios de código

- **`src/lib/notify-external.ts`**: reemplazar `sendWhatsApp` (Meta, itera teléfonos) por
  `sendWhatsAppGroup(text)` (Green-API, un único `chatId`). `sendExternalAviso` decide si
  empuja según `NOTIFY_WHATSAPP_EVENTS`. Se mantiene: no-op silencioso si no hay config,
  nunca lanza, email (Resend) intacto.
- **`src/lib/env.ts` + `.env.example`**: nuevas vars
  - `GREENAPI_ID_INSTANCE` (secreto)
  - `GREENAPI_API_TOKEN` (secreto)
  - `GREENAPI_GROUP_CHAT_ID` (ej. `120363XXXXXXXXXXXX@g.us`)
  - `NOTIFY_WHATSAPP_EVENTS` (opcional; por defecto todos los de la tabla A.4)
  - se deprecan `WHATSAPP_API_URL` / `WHATSAPP_API_TOKEN` / `OWNER_PHONE` / `ADMIN_PHONE`
- **Sin migración, sin tabla nueva** para esta parte.
- Endpoint `POST /api/notificaciones/test` (solo OWNER) → manda un mensaje de prueba al grupo.
  Botón "Enviar prueba" en la página `/notificaciones` (junto a "Revisar vencimientos").

### B.4 Formato de los mensajes al grupo (todos legibles, español)

```
🟢 PAGO RECIBIDO
BOV-856 · Fabián Rico
$270.000 · semana del 25 ago – 31 ago
https://<app>/pagos/historial
```

```
🧾 GASTO APROBADO
BCP-242 · Cambio de pastillas de freno
$180.000 · aprobado por Carlos
https://<app>/aprobaciones
```

```
🔴 CUOTA EN MORA
BYK-745 · el profe · debe $270.000 (3 días de atraso)
https://<app>/pagos
```

```
🛠️ NUEVA NOVEDAD
CVD-343 · categoría: mecánica
"El carro está fallando al arrancar en frío"
https://<app>/novedades/<id>
```

```
⚠️ SOAT POR VENCER
BOV-856 · vence en 15 días (23 sep 2026)
https://<app>/vehicles/BOV-856
```

Prefijo emoji por tipo: 🟢 pago · 🧾 gasto aprobado · 🔴 mora · 🛠️ novedad · 📅 cita ·
✅ aprobación · ⚠️ vencimiento.

---

## 5. Parte C — Estado de SOAT y tecnomecánica

Estado **derivado** de `expiryDate` (sin cambio de schema).

### C.1 Helper único en `src/lib/utils.ts`

```ts
export type EstadoVencimiento = 'VIGENTE' | 'POR_VENCER' | 'VENCIDO' | 'SIN_DATO'

export function estadoVencimiento(expiry: Date | string | null): {
  estado: EstadoVencimiento
  dias: number | null   // días hasta el vencimiento (negativo = hace cuántos venció)
}
```

Umbrales: `VENCIDO` si `dias < 0` · `POR_VENCER` si `0 ≤ dias ≤ 30` · `VIGENTE` si `dias > 30` ·
`SIN_DATO` si no hay fecha.

### C.2 Dónde se muestra

- **Listado de vehículos** (`/vehicles`): chip de estado para SOAT y tecno en cada tarjeta/fila.
- **Ficha del vehículo** (`/vehicles/[plate]`): el bloque `DocAlert` actual se reescribe para
  mostrar el estado con badge de color (verde / ámbar / rojo) + "vence en X días" / "venció hace X días".
- **Reporte legal** (`/reports/legal`): alinear su `clasificar` interno a los mismos umbrales
  (hoy usa 4 niveles: vencida / crítica / próxima / vigente → mapear crítica+próxima = POR VENCER,
  o dejar los 4 pero calculados con el mismo helper).
- **Hoja de vida** (solo OWNER) y **dashboard**: reusar el badge si hay hueco natural (opcional).

### C.3 Componente

`src/components/vehicles/EstadoDocBadge.tsx` — recibe `expiry` y `label`, pinta el badge.
Named export, tipado con `interface Props`, sin `'use client'` (es puro render).

Colores: `VIGENTE` emerald · `POR_VENCER` amber · `VENCIDO` red · `SIN_DATO` slate.

---

## 6. Migración

**Ninguna.** P11 no toca el schema:
- Parte A: reusa `Notification`.
- Parte B: solo env vars.
- Parte C: estado derivado en runtime.

---

## 7. Verificación

- **Servicios (smoke-test):** generar cada `type` de `Notification` y confirmar que las filas
  in-app caen en el rol correcto (incluye DRIVER y MECANICO); confirmar qué tipos disparan
  `sendWhatsAppGroup` según `NOTIFY_WHATSAPP_EVENTS`.
- **WhatsApp real:** alta en Green-API + QR con +57 323 530 8893 → botón "Enviar prueba" →
  mensaje llega al grupo. Luego registrar un pago real → llega al grupo **y** al in-app de
  OWNER/ADMIN con el formato de §B.4.
- **HTTP:** `/portal/avisos` y `/taller/avisos` → 200 con su login; contador en `PortalNav` /
  `TallerNav`.
- **Parte C:** poner un SOAT a −5 días → badge VENCIDO rojo en listado y ficha; a +15 →
  POR VENCER ámbar; a +200 → VIGENTE verde. Cuadra con el reporte legal.
- **Móvil:** `/portal/avisos` y `/vehicles` en viewport de celular.
- `build` / `lint` / `tsc` verdes. Datos de prueba borrados al final. HANDOFF + SPEC actualizados.

---

## 8. Fuera de alcance

- Preferencias por usuario (matriz de canales por persona).
- Panel de configuración en la app (Cale eligió env vars).
- Campana desplegable con preview.
- Push web / PWA.
- Email a conductores / mecánico.
- Segundo grupo o canal por rol.

---

## 9. Estimado

~1.5 días.
- Parte A (páginas + contadores DRIVER/MECANICO) ≈ 0.5 día
- Parte B (adaptador Green-API + env + endpoint de prueba + formatos) ≈ 0.5 día
  *(el alta en Green-API y el escaneo del QR los hace Cale; yo dejo el código y la guía)*
- Parte C (helper + badge + 3 vistas + alinear reporte legal) ≈ 0.5 día

---

## 10. Lo único que queda por confirmar

1. **"Gastos aprobados" al grupo** = ¿todo gasto/mantenimiento que el OWNER aprueba en
   `/aprobaciones`, o también los que el OWNER registra directo (sin pasar por aprobación)?
   (Propongo: ambos — cualquier gasto que quede `APPROVED`.)
2. **Umbral "POR VENCER"** para SOAT/tecno: ¿30 días está bien, o prefieres 45?
3. Vía libre para ejecutar con este spec.
