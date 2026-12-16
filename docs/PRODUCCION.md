# Paso a producción

Guía y checklist para publicar Malla AI (dashboard + n8n + motor de agentes) en un servidor propio. Revisada contra el código el 12 de diciembre de 2026. Marca las casillas en un issue o copia esta lista; hay una versión interactiva en el artefacto del proyecto.

**Arquitectura en producción** (todo en un VPS con Docker, un solo `docker compose`):

```
Internet ──443──▶ Caddy ──▶ dashboard:3100 ──▶ n8n:5678 (webhooks, red interna) ──▶ motor-claude:3200 ──▶ API de Anthropic
                    └────▶ n8n:5678 (solo la interfaz; los webhooks se bloquean desde fuera)
Supabase y los demás servicios externos se llaman desde el dashboard y n8n.
```

Solo Caddy publica puertos (80 y 443). n8n y el motor no tienen puerto en el host. Los webhooks de los agentes no tienen autenticación, por eso Caddy los bloquea desde internet (`/webhook/*`): solo el dashboard los llama, por la red interna.

---

## 1. Antes de empezar (una vez)

- [ ] **Dominio** `eje-operativo.cl` y un **VPS** (Ubuntu LTS, 2 vCPU / 4 GB de RAM como mínimo razonable) con Docker y el plugin de compose.
- [ ] **DNS**: registros `A` de `app.` y `n8n.` hacia la IP del servidor.
- [ ] **Firewall**: solo 22 (SSH), 80 y 443 abiertos. SSH con clave, sin contraseña.
- [ ] **Clave de API de Anthropic** (consola de Claude) con **límite de gasto y alertas**. Nunca iniciar sesión en claude.ai en el servidor: la suscripción es solo para desarrollo local.
- [ ] **Correo del dominio** (SMTP) con SPF, DKIM y DMARC, para los avisos del CRM.
- [ ] **Supabase**: todas las migraciones de `supabase/migraciones/` aplicadas (la última: `2026-11-30_cuota_mensual.sql`). El plan gratuito no hace respaldos automáticos: ver sección 5.

## 2. Instalar

```bash
git clone https://github.com/RafaelcorderoYepez/ai-agency.git && cd ai-agency
cp .env.example .env                       # rellénalo (ver abajo)
cp .env.produccion.example .env.produccion # ANTHROPIC_API_KEY
cp dashboard/.env.produccion.example dashboard/.env.produccion
chmod 600 .env .env.produccion dashboard/.env.produccion
```

En **`.env`** (raíz), además de las claves de siempre (Supabase, Tavily, Google Places, SMTP…):

| Variable | Valor en producción |
|---|---|
| `COMPOSE_FILE` | `docker-compose.yml:docker-compose.produccion.yml` |
| `COMPOSE_PROFILES` | `produccion` |
| `DOMINIO_APP` / `DOMINIO_N8N` | `app.eje-operativo.cl` / `n8n.eje-operativo.cl` |
| `MOTOR_CLAUDE_URL` | `http://motor-claude:3200` |
| `MOTOR_CLAUDE_TOKEN` | uno **nuevo**: `openssl rand -hex 24` |
| `N8N_ENCRYPTION_KEY` | nuevo (`openssl rand -hex 32`) si instalas de cero; **la misma** si migras el volumen de n8n. No se cambia nunca después. |
| `RECORDATORIO_EMAIL_*`, `URL_DASHBOARD` | tu correo y `https://app.eje-operativo.cl` |

En **`dashboard/.env.produccion`**: `ADMIN_PASSWORD` fuerte (es lo único que protege el CRM), `NEXT_PUBLIC_URL_PUBLICA=https://app.eje-operativo.cl`, las claves de Supabase y el **mismo** `MOTOR_CLAUDE_TOKEN`. No copies el `.env.local` de desarrollo. Guarda los tres archivos de secretos también en un gestor de contraseñas (sobre todo `N8N_ENCRYPTION_KEY`).

Levantar:

```bash
docker compose up -d --build     # n8n, motor-claude, dashboard y Caddy (certificados HTTPS automáticos)
docker compose ps                # todos "running"
```

**Entra enseguida a `https://n8n.eje-operativo.cl` y crea la cuenta de propietario**: el primero que entra la crea. Después:

```bash
./scripts/n8n-setup.sh           # crea credenciales desde .env, importa y publica los flujos
```

- [ ] Flujos programados activos en n8n: recordatorio CRM (8:00), cadencia (7:30), mensualidades (7:45), informe semanal (lunes 8:15) y el aviso de propuesta. Los de correo solo se importan si `SMTP_*` está en `.env`.
- [ ] Borrar la credencial sin uso `credAnthropic001` desde la interfaz de n8n.

## 3. Probar tras publicar

- [ ] `https://app.eje-operativo.cl/login` abre y el acceso con `ADMIN_PASSWORD` funciona. Tras 10 intentos fallidos desde una IP, responde 429 durante 15 minutos.
- [ ] `https://n8n.eje-operativo.cl/webhook/agente-investigador` responde **403** (bloqueado desde fuera).
- [ ] Abrir un enlace de diagnóstico con `?lead=<id>` desde el CRM, enviarlo y comprobar que vincula el lead y genera la propuesta automática.
- [ ] Ejecutar un agente desde el dashboard (usa el motor con la clave de API).
- [ ] CRM → «Buscar contactos»; crear un cliente con cuota y ver sus mensualidades.
- [ ] Ejecutar una vez cada flujo programado y confirmar que llegan los correos.

## 4. Actualizar

```bash
git pull
docker compose up -d --build
./scripts/n8n-setup.sh           # solo si cambió algún flujo (flujo_*.json) o las credenciales
```

Si cambia una migración, aplícala en Supabase **antes** de levantar la versión nueva. Para actualizar n8n, cambia `N8N_VERSION` en `.env` (hoy 2.48.7), revisa las notas de la versión y haz un respaldo antes.

**Volver atrás:** `git checkout <commit anterior> && docker compose up -d --build`. El volumen de n8n se restaura desde el respaldo (sección 5) si una actualización lo dañó.

## 5. Respaldos

El código está en git; lo que **no** está: la base de n8n (credenciales cifradas, flujos, ejecuciones) y los datos de Supabase.

```bash
./scripts/respaldo.sh            # copia el volumen de n8n (y Supabase si defines SUPABASE_DB_URL en .env)
```

- [ ] Programarlo cada noche: `30 3 * * * cd /ruta/ai-agency && ./scripts/respaldo.sh >> respaldos/respaldo.log 2>&1`
- [ ] **Sacar las copias del servidor** (rclone, scp, almacenamiento de objetos): un respaldo en el mismo disco no protege de perderlo.
- [ ] Probar una restauración al menos una vez.
- [ ] Supabase gratuito no tiene copias automáticas: usa `SUPABASE_DB_URL` o evalúa un plan pago antes de tener datos reales de clientes.

Restaurar n8n (con el servicio parado): `docker compose stop n8n`, vaciar el volumen y extraer el `.tar.gz` en él, `docker compose start n8n`. Necesitas la misma `N8N_ENCRYPTION_KEY`.

## 6. Seguridad: lo que ya hay y lo que queda

Ya está: `ADMIN_PASSWORD` + cookie `httpOnly`/`Secure`/`SameSite=strict`; rutas del consultor protegidas; Supabase y n8n solo desde el servidor (nunca el navegador); webhooks de n8n bloqueados desde internet; límite de 10 accesos por IP cada 15 min al login y 8 envíos por IP y hora a la encuesta pública; honeypot en la encuesta; la propuesta automática tiene tope por hora; lectura de sitios web con protección contra SSRF.

Límites a conocer:
- El limitador de peticiones vive **en memoria de una sola instancia** del dashboard; si algún día hay varias, hay que moverlo al proxy o a Redis. La IP la toma de `X-Forwarded-For` (Caddy la fija), así que el dashboard **no debe publicarse sin Caddy delante**.
- Una sola contraseña de consultor, sin usuarios ni doble factor.
- Caddy no limita por sí solo (la imagen oficial no trae el módulo); si hay abuso, pon Cloudflare delante.

## 7. Claves y costos

- [ ] Restringir la clave de **Google Places** (por IP del servidor) y poner un tope diario.
- [ ] Revisar límites y facturación de **Tavily** y de **Anthropic**.
- [ ] Las tasas de cambio fijas están en `dashboard/src/lib/hablahora/planes.ts` (`TASAS`) y en `flujo_informe_semanal.json` (`TASAS_FIJAS`): mantenerlas iguales y revisarlas de vez en cuando.

## 7b. n8n de los clientes (opcional, cuando haya un cliente con automatización)

Segundo n8n solo para los flujos de los negocios clientes: ver `docs/N8N_CLIENTES.md`.

- [ ] `COMPOSE_PROFILES=produccion,clientes`, `DOMINIO_FLUJOS` (DNS `A`) y `N8N_CLIENTES_ENCRYPTION_KEY` propia respaldada aparte.
- [ ] `./scripts/n8n-clientes-setup.sh` y acceso al editor por túnel SSH (`127.0.0.1:5679`, sin puerto público).
- [ ] `https://<DOMINIO_FLUJOS>/` responde 404 y el editor no es alcanzable desde internet; un POST de prueba a un webhook de un flujo publicado responde.
- [ ] Contrato de tratamiento de datos, licencia de n8n confirmada y cuota mensual de mantenimiento definida.

## 8. HablaHora y negocio

- [ ] Antes de entregar WhatsApp a un cliente real: HablaHora desplegado con https público, y probado un número propio de un negocio. Ya probado con el número de prueba de Meta: conversación y reservas (2026-12-13), BAJA/ALTA (2026-12-14) y, con las plantillas aprobadas por Meta, confirmación, cancelación y recordatorio (2026-12-16). Cada negocio nuevo debe crear y aprobar sus propias plantillas.
- [ ] Alinear los planes internos de HablaHora (300 y 1.500 conversaciones, sin precio) con los de la agencia (150, 300 y 800 conversaciones).
- [ ] Instagram, Messenger y Calendar siguen con `disponible: false` hasta pasar la revisión de Meta y la verificación de Google.
- [ ] Recalcular precios tras un mes de costos reales (hoy salen de 35 conversaciones de prueba por chat web).

## 9. Legal y privacidad

- [ ] **Aviso de privacidad y consentimiento** en la encuesta pública (recoge nombre, correo y teléfono). Revisarlo con la normativa de cada país donde operas (en Chile, la Ley 19.628 y su reforma).
- [ ] Términos de la suscripción de HablaHora y de las propuestas.
- [ ] Los correos encontrados en sitios web son para contacto **manual**; incluye siempre una forma de pedir no recibir más mensajes.

## 10. Pendiente de verificar en el servidor real

No se pudo probar sin servidor: la emisión de certificados de Caddy, el comportamiento de `X-Forwarded-For` real, el envío de correos con el SMTP del dominio y el rendimiento con varios usuarios. Se probaron en local: la imagen del dashboard, la validación del compose de producción, el login con límite, la cookie `Secure`, la creación del respaldo del volumen de n8n (se listó su contenido; la restauración completa no se ensayó).
