# Deploy a Vercel — FlotaManager

Estado al 30-ago-2026. Casi todo listo; **faltan 4 variables secretas y el deploy final**.

## Lo que YA está hecho

- Rama `feat/v4-fundacion` pusheada · **PR #1** abierto a `main`:
  https://github.com/caletorres59/app-carros/pull/1
- `build` corre `prisma generate && next build` (commit `7455261`).
- Proyecto de Vercel **`app-carros`** creado en el team `torres-asociados` y linkeado
  (`.vercel/` local, gitignored).
- Variables de entorno de **Production** ya cargadas en Vercel:
  `STORAGE_DRIVER`, `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `OWNER_EMAIL`,
  `ADMIN_EMAIL`, `CRON_SECRET` (generado nuevo), `NEXTAUTH_URL` (placeholder, se corrige abajo).
- `vercel.json` con el cron diario de `/api/alerts/sweep` (12:00 UTC = 7am Pereira).

## Paso 1 — Cargar las 4 variables SECRETAS (las hacés vos)

No las puedo cargar yo (contienen contraseñas / claves). Los valores están en tu
`.env.local`. Pegá este bloque en la terminal de Claude Code con `!` adelante, o
corrélo en una terminal normal dentro del proyecto:

```bash
for k in DATABASE_URL DIRECT_URL NEXTAUTH_SECRET SUPABASE_SECRET_KEY; do
  grep "^$k=" .env.local | sed "s/^$k=//; s/^\"//; s/\"$//" | vercel env add "$k" production
done
```

Los valores viajan de tu archivo local directo a tu cuenta de Vercel, sin mostrarse.

## Paso 2 — Deploy (lo hago yo, o vos)

```bash
vercel --prod
```

Al terminar imprime la URL de producción (algo como
`https://app-carros-xxxx.vercel.app`).

## Paso 3 — Corregir NEXTAUTH_URL con la URL real

```bash
vercel env rm NEXTAUTH_URL production --yes
printf 'https://LA-URL-REAL.vercel.app' | vercel env add NEXTAUTH_URL production
vercel --prod   # redeploy para que tome el valor
```

## Paso 4 — Verificar

- Entrar a la URL → login OWNER (`caletorres.eam@gmail.com` / tu clave del seed).
- Probar el botón "Revisar vencimientos" en `/notificaciones`.
- El cron corre solo cada día; para probarlo a mano:
  `curl -H "Authorization: Bearer <CRON_SECRET>" https://LA-URL/api/alerts/sweep`
  (el `CRON_SECRET` quedó en `scratchpad/cron-secret.txt` de esta sesión, o
  `vercel env pull` para traerlo).

## Notas

- La app de producción usa **la misma base de Supabase** que ya está migrada (P1).
  No hay que correr migraciones.
- Para auto-deploy en cada push: en el dashboard de Vercel, Settings → Git →
  conectar el repo `caletorres59/app-carros` (el connect por CLI falló, es 1 clic
  en la web).
- Email de avisos: sigue apagado. Para prenderlo, agregar `RESEND_API_KEY` +
  `MAIL_FROM` (ver `.env.example`).

## WhatsApp a un grupo (P11 — Green-API)

Los avisos de owner/admin (pagos, gastos aprobados, mora, novedades, citas,
vencimientos) se pueden empujar a un grupo de WhatsApp existente. Es gratis pero
el alta la tenés que hacer vos (una vez):

1. Crear cuenta en **green-api.com** → nueva instancia, plan **Developer** (gratis).
2. En el panel, **vincular tu número +57 323 530 8893** escaneando el QR (como
   WhatsApp Web). Green-API usa el protocolo de WhatsApp Web, no la API oficial de
   Meta (Meta no envía a grupos).
3. Copiar del panel `idInstance` y `apiToken` a `.env.local`:
   ```
   GREENAPI_ID_INSTANCE="1101000001"
   GREENAPI_API_TOKEN="abcd...."
   ```
4. Con esas dos puestas, correr `npm run whatsapp:grupos` — lista tus grupos con
   su `chatId`. Pegar el del grupo correcto:
   ```
   GREENAPI_GROUP_CHAT_ID="120363XXXXXXXXXXXX@g.us"
   ```
5. Cargar las mismas 3 variables en Vercel (Production):
   `for k in GREENAPI_ID_INSTANCE GREENAPI_API_TOKEN GREENAPI_GROUP_CHAT_ID; do
   grep "^$k=" .env.local | sed "s/^$k=//; s/^\"//; s/\"$//" | vercel env add "$k" production; done`
6. Probar: en `/notificaciones` (OWNER/ADMIN) botón **"Probar WhatsApp"** → debe
   llegar un mensaje al grupo.

Si algún día WhatsApp bloquea el número por API no oficial, se pierde WhatsApp Web
en ese teléfono hasta reactivar. Volumen bajo a un grupo propio ≈ riesgo bajo.
