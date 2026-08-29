# HANDOFF — FlotaManager

**Última sesión: 29 ago 2026** · rama `feat/v4-fundacion` · Claude Code (autónomo mientras Cale estaba fuera)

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
| Transacciones | 202 (201 con valor + 1 ajuste) — **suma $43.555.700 ✅ cuadra al peso** |
| Cuotas semanales | 93 (generadas del histórico de pagos) |
| Mantenimientos | 19 |
| Documentos (Storage) | 38 (comprobantes + facturas + fotos) — 21 ligados a su transacción |
| Días trabajados | 1 (el "NO TRABAJO" del Excel) |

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

---

## ⏭️ Lo que sigue (NO hecho — necesita revisión de Cale o insumos)

### Inmediato cuando vuelva Cale
- Revisar la app corriendo (`npm run dev`, login OWNER)
- Confirmar los 5 puntos provisionales de arriba → ajustar `prisma/seed.ts` y re-`npm run seed`
- Dejar los exports de WhatsApp en `HdvCarros/whatsapp/<chat>/` → correr `npm run import:whatsapp -- --dry-run` y revisar el mapeo antes de importar
- Decidir si hacer `git push` de la rama y abrir PR

### P2 — Arquitectura en capas + RBAC (no empezado)
- `src/lib/auth/policy.ts` con `assertCan(user, accion, recurso)` — hoy los chequeos de rol están inline en las API routes (`if role === 'DRIVER'`)
- Zod en todos los endpoints (`src/lib/validators/`)
- `AuditLog` en todas las mutaciones (`src/lib/audit.ts`)
- `middleware.ts` → renombrar a `proxy.ts` (Next 16 lo pide; hoy sale un warning)
- Mover la lógica de dashboard/reports que aún vive en páginas… (ya está casi todo en `lib/services`)

### P3+ (ver SPEC.md §7)
- Portal del conductor real + módulo Novedades
- Pagos con comprobante + motor de cuotas semanales + dashboard tiempo real (Supabase Realtime)
- Documentos/facturas/contratos UI
- Días trabajados + todos los reportes
- Alertas SOAT/tecno + notificaciones WhatsApp

---

## Notas técnicas / gotchas

- **Prisma 7**: las URLs NO van en `schema.prisma`. Runtime usa `@prisma/adapter-pg` (`src/lib/db.ts`), migraciones usan `datasource.url = DIRECT_URL` en `prisma.config.ts`.
- **Middleware en Edge**: no puede importar `db`/`pg`. Por eso `auth.config.ts` (sin BD) vs `auth.ts` (con BD). Si tocas auth, respeta esa división.
- **Scripts de prisma/**: corren con `tsx --env-file=.env.local`. Usan `prisma/_client.ts` (conexión por `DIRECT_URL`).
- **`maintCategory`** en el importador clasifica por palabras clave del texto — algunas quedaron aproximadas (ej. una lavada quedó como "Cambio de aceite"). El admin puede corregir.
- El importador de Excel es **idempotente** por `source='import:excel'`. Para rehacer: `npm run import:excel -- --force`.
- `HdvCarros/` y `Carros.xlsx` están gitignored — son la fuente de importación, viven solo local.
