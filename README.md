# Tu Agencia dentro de la IA

Pipeline de agentes de IA para una agencia digital B2B. A partir de un **nicho** (por ejemplo, _"estudios contables para pymes en Lima, Perú"_), los agentes investigan el mercado, escriben el copy de venta, buscan prospectos, arman la propuesta comercial y construyen los entregables para el cliente: una landing y un flujo de automatización.

El proyecto incluye además una **Herramienta de Diagnóstico y Preventa**: un formulario público por nicho que recoge las necesidades del cliente potencial y un panel donde el consultor ajusta el precio y genera la propuesta y la documentación técnica.

**Stack:** n8n (orquestación) · Claude vía Claude Agent SDK (`motor-claude/`, agentes) · Tavily (búsqueda web) · Google Places (prospección) · Supabase/Postgres (datos) · Next.js (dashboard).

---

## Cómo funciona

```
          nicho_objetivo
                │
   ┌────────────▼────────────┐
   │ 1. Investigador         │  mercado, competidores, dolores, cliente ideal (con búsqueda web)
   │ 2. Marketing            │  landing, emails en frío, WhatsApp/LinkedIn, anuncios
   │ 3. Prospectador         │  leads reales de Google Maps, calificados y con gancho personalizado
   │ 4. Comercial            │  propuesta comercial base del nicho
   │ 5. Constructor          │  landing HTML + flujo n8n importable para el cliente
   │    └ 5.2 Config.        │  configuración de la app de diagnóstico (es/en)
   │    └ 5.3 Por cliente    │  landing + flujo n8n con los datos reales de un cliente
   └────────────┬────────────┘
                │ cada agente guarda su resultado en una columna jsonb
         Supabase: "Proyectos"
                │
   Dashboard (Next.js) ── ejecuta agentes, muestra entregables
                └── /diagnostico/[id] ── survey público → diagnosticos_clientes → Panel de Consultor
```

Cada agente es un **flujo de n8n** que se dispara por webhook con `{ "proyecto_id": N }`. Todos siguen el mismo patrón:

> validar entrada → leer fila → validar estado → agente de IA → parsear JSON → guardar → responder

### Los agentes

| # | Agente | Webhook | Lee | Escribe | Estado al terminar |
|---|---|---|---|---|---|
| 1 | Investigador | `agente-investigador` | `nicho_objetivo` | `output_research` | `research_listo` |
| 2 | Marketing | `agente-marketing` | research | `output_copy` | `copy_listo` |
| 3 | Prospectador | `agente-prospectador` | research (`cliente_ideal`) | `output_leads` | `leads_listos` |
| 4 | Comercial | `agente-comercial` | research + copy | `output_propuesta` | `propuesta_lista` |
| 5 | Constructor | `agente-constructor` | research + copy + propuesta | `output_construccion` | `construido` |
| 4.2 | Propuesta personalizada | `agente-propuesta-personalizada` (body `{ "lead_id" }`) | un lead del CRM + propuesta base, diagnóstico, historial, contrato y su web | `leads.propuesta_ia` | _(no cambia)_ |
| 5.2 | Configurador Diagnóstico | `agente-diagnostico` | research + propuesta | `config_diagnostico` | _(no cambia)_ |
| 5.3 | Constructor por cliente | `agente-constructor-cliente` (body `{ "cliente_id", "incluir_landing"?, "forzar"? }`) | un cliente: contrato, propuesta personalizada, diagnóstico, notas del CRM y su web | `clientes.construccion` | cliente `onboarding` → `construccion` |

Notas:
- **Agente 3:** llama a Google Places API (New), elimina duplicados y descarta los negocios sin teléfono ni web, con un máximo de 45 leads. Nunca hace retroceder el `estado` de un proyecto.
- **Agente 4:** todo lo que genera va dirigido al cliente salvo `notas_internas`, que son supuestos y cifras que el vendedor debe confirmar. **Hay que quitarlas antes de enviar una propuesta.**
- **Agente 5:** hace dos llamadas al modelo, una para la landing y otra para el flujo. Tarda unos 3 minutos. `python3 exportar_construccion.py <id>` exporta sus entregables a `entregables/proyecto_<id>/`.
- **Agente 4.2:** reescribe la propuesta base del nicho para **un negocio concreto** (se lanza desde la ficha del lead en el CRM, desde la etapa "Respondió"). Usa su diagnóstico, tus notas del CRM, su contrato si ya es cliente (lo respeta exactamente) y el texto de su web (Tavily). Resuelve los supuestos de `notas_internas` y separa una parte **solo interna** (supuestos resueltos, pendientes de confirmar, notas) que nunca se exporta. Tarda 1–2 minutos. Convive con la propuesta de plantilla del Panel de Consultor.
- **Agente 5.3:** construye los entregables de **un cliente** (se lanza desde su ficha en `/clientes`, en Onboarding o Construcción). La landing es para **los clientes del negocio** (pacientes, compradores): sus servicios reales, formulario `{nombre, whatsapp, servicio, mensaje, origen}`, consentimiento según la ley de datos del país y botón de WhatsApp. Solo se genera si el contrato incluye sitio web (casilla marcada según el alcance). El flujo de n8n implementa **todos los módulos contratados**, con un nodo "Configuración del negocio" donde lo que falta confirmar queda como `PENDIENTE: …`. Nunca inventa datos (testimonios, precios, horarios) ni usa las notas internas. Tarda unos 3 minutos. `python3 exportar_construccion.py --cliente <uuid>` lo exporta a `entregables/cliente_<nombre>/`.
- **Agente 5.2:** genera la configuración en español (la versión canónica, con los precios) más `traduccion_en`, que contiene solo los textos en el mismo orden.
- Si un proyecto ya tiene resultado o está en un estado inesperado, el webhook responde **409**. Para forzar la ejecución, añade `"forzar": true` al body.

---

## Herramienta de Diagnóstico y Preventa

| Ruta | Acceso | Qué es |
|---|---|---|
| `/diagnostico/[id]` | **Pública** | Survey multi-step para el cliente potencial |
| `/diagnostico/[id]/admin` | Consultor | Panel con leads, motor de precios y documentos |

**Survey público.** Todo se alimenta de `config_diagnostico`: textos, opciones, moneda, ley de protección de datos y pasarelas de pago locales. Si el proyecto aún no tiene esa configuración, usa una genérica en USD.
- **Pasos:** contacto → negocio → (si pide sitio web) presencia digital, especialidades y funcionalidades → automatización.
- **Idiomas e interfaz:** español/inglés, modo claro/oscuro y un menú de accesibilidad (tamaño del texto, escala de grises, alto contraste, contraste negativo, contraste suave, enlaces subrayados y fuente legible).
- **Validación en el servidor:** solo se aceptan opciones que existan en la configuración, y el precio se recalcula en el servidor.

**Panel de Consultor.**
- **Vista general:** KPIs (total, nuevos, propuestas enviadas) y tabla filtrable.
- **Vista de detalle:** motor de precios editable (líneas, descuento y total en la moneda local), condiciones de pago, notas y estado del diagnóstico.
- **Documentos:** 5 en Markdown (**Propuesta Comercial, PRD, TRD, UX/UI Specs y Dev Notes**), en español o inglés, con opciones para copiarlos, descargarlos en `.md` o `.pdf` y enviar la propuesta por email.
- **Notas del consultor:** aparecen en el PRD y en Dev Notes, **nunca en la propuesta**.

---

## CRM (`/crm`)

Embudo de leads unificado, junto a "Agentes" en la cabecera del dashboard.

- **Origen de los leads:** prospección (agente 3, se importan sin duplicar con el botón "Importar leads del Agente 3" y también solos al ejecutar el agente desde el dashboard), diagnóstico (survey) y manuales.
- **Etapas:** `nuevo → contactado → respondió → reunión → propuesta enviada → ganado / perdido`. Tablero Kanban con arrastrar y soltar, y vista de lista con búsqueda y filtros.
- **Ficha del lead:** WhatsApp con el gancho del agente 3 prellenado (al abrirlo se registra en el historial y el lead pasa de "nuevo" a "contactado"), llamada y email, próxima acción con fecha, valor estimado, datos de Google Maps e historial de actividades.
- **Móvil o fijo:** se detecta por la numeración (Chile, Perú, Colombia, Argentina, España) para saber a quién escribir por WhatsApp y a quién llamar.
- **WhatsApp siempre manual:** el CRM prepara el mensaje, pero no envía nada solo (política de Meta para mensajes en frío).
- **Borrador de mensaje con IA:** desde la ficha, "Generar borrador" redacta un WhatsApp (primer contacto, seguimiento 1 o 2, según los WhatsApp ya registrados) con el dato real del negocio y una versión alternativa más corta (`prompts/03_2_mensaje_prospecto.md`, vía el motor de agentes; requiere la migración `2026-11-29_mensaje_ia.sql`). Se guarda en `leads.mensaje_ia`; no registra actividad ni cambia la etapa, y el envío sigue siendo manual.
- **Survey ↔ lead:** desde la ficha, "Preparar enlace del diagnóstico" escribe un WhatsApp con el enlace del survey (`/diagnostico/<proyecto>?lead=<id>`). Cuando llega un diagnóstico se vincula a su lead (por ese enlace, por teléfono o por email) y el lead pasa a "respondió"; si no existe, se crea uno nuevo. "Importar" también vincula los diagnósticos recibidos antes del CRM.
- **Sincronización con el Panel de Consultor:** propuesta enviada, ganado y perdido se reflejan en ambos sentidos entre el diagnóstico y su lead.
- **Cadencia:** al abrir WhatsApp, si el lead no tiene un seguimiento futuro, se agenda uno a 3 días.
- **Recordatorio diario por email** (lunes a viernes, 8:00, `flujo_recordatorio_crm.json`): lista los **pagos de clientes vencidos o que vencen hoy** (con el total vencido por moneda) y los **seguimientos de leads** de hoy y vencidos. Se activa rellenando `SMTP_*` en `.env`; el destinatario es `RECORDATORIO_EMAIL_PARA` o, si está vacío, `SMTP_USER`. Si un día no hay seguimientos, no se envía nada. Para enviarlo en el momento, abre el flujo "CRM - Recordatorio diario de seguimientos" en n8n y pulsa **Ejecutar ahora**.

---

## HablaHora: asistente de reservas con suscripción

La agencia vende **HablaHora** (asistente de chat para reservas, producto aparte) como **cuota mensual + implementación única**. El catálogo está en `dashboard/src/lib/hablahora/planes.ts` (única fuente; los agentes no inventan planes ni precios):

| | Esencial | Profesional | Avanzado |
|---|---|---|---|
| Cuota mensual (neta, USD de referencia) | 49 | 99 | 249 |
| Conversaciones incluidas / mes | 150 | 300 | 800 |
| Canales | chat web | web + WhatsApp | + Instagram, Messenger y Google Calendar (cuando pasen las revisiones de Meta/Google) |
| Sitios / profesionales / fuentes de conocimiento | 1 / 3 / 5 | 2 / 10 / 25 | 5 / 25 / 50 |
| Módulos de rubro (pedidos, inventario) | no | no | sí |
| Implementación única (neta, USD) | 150 | 350 | 700 |

Cada conversación extra cuesta 0,25 USD. Los montos se convierten a la moneda del proyecto (CLP, PEN, COP, MXN, ARS, EUR, USD) con tasas aproximadas editables en el mismo archivo; otras monedas no ofrecen HablaHora. Los mensajes por plantilla de WhatsApp los factura Meta al negocio, no forman parte de la cuota. Dimensionado con el costo real medido en HablaHora (~0,09 USD por conversación con Sonnet 5.5; se planifica con 0,10), con margen de unas 3 veces sobre el costo de IA a cupo lleno (sin hosting ni soporte).

- **Encuesta:** último paso "Asistente de reservas" (HablaHora con elección de plan, automatización a medida, "recomiéndame" o ninguna). El servidor valida contra el catálogo y recalcula los montos.
- **Propuesta y documentos:** la implementación única entra en la tabla de inversión y la cuota va en un bloque aparte "Suscripción mensual" (con impuesto), sin mezclarse con los hitos de pago.
- **Cliente:** al convertir un lead ganado, el diálogo sugiere plan y cuota; el inicio de la cuota se fija cuando el asistente esté en marcha, y cada día a las 7:45 el flujo `flujo_mensualidades_diarias.json` crea las mensualidades que faltan hasta 30 días adelante (idempotente; omite clientes pausados o terminados), y el botón "Generar mensualidades" de la ficha hace lo mismo a demanda. Requiere aplicar `supabase/migraciones/2026-11-30_cuota_mensual.sql`.
- **Construcción (agente 5.3):** con HablaHora no duplica agendamiento ni recordatorios, deja un marcador para el chat y el onboarding suma las tareas de alta.
- **Informe semanal:** muestra el ingreso recurrente (MRR) por moneda y los clientes con cuota sin fecha de inicio.

## Clientes (`/clientes`)

Cuando un lead del CRM llega a **Ganado**, su ficha muestra **"Convertir en cliente"**. El cliente se crea con los datos del lead y, si llenó el survey, con el monto, la moneda, las condiciones de pago y el alcance de su diagnóstico.

- **Al ganar un lead:** "Convertir en cliente" abre un diálogo ya rellenado con el monto (propuesta > diagnóstico > valor estimado del lead, con las otras cifras como alternativa), las condiciones de pago (las del diagnóstico o, si no hay, "30% al iniciar, 40% en el piloto, 30% al final"), el alcance y la fecha de inicio; lo revisas, lo ajustas y confirmas, y los hitos de pago se calculan con esos valores. Los leads ganados sin cliente llevan la etiqueta **Sin cliente**, tienen filtro propio en el CRM y salen en el informe semanal.
- **Todo cliente viene de un lead del CRM** (si llega por otra vía, crea antes un lead manual). Un lead que es cliente **no se puede borrar**: hay que eliminar primero el cliente.
- **Propuesta personalizada:** la ficha muestra la del Agente 4.2, heredada de su lead.
- **Entregables (Agente 5.3):** genera la landing y el flujo de n8n del cliente; vista previa, descarga de `index.html` y del flujo `.json`, módulos implementados, configuración pendiente y avisos de calidad. Al generarlos, un cliente en Onboarding pasa a Construcción (queda anotado en el historial de su lead).
- **Estados:** `onboarding → construcción → piloto → activo / pausado / terminado`.
- **Onboarding:** lista de 8 tareas estándar (contrato, primer pago, accesos, logo, textos, fotos, dominio, WhatsApp) más las que añadas; cada casilla guarda su fecha.
- **Pagos por hitos:** se generan solos a partir de las condiciones (p. ej. "50% al iniciar, 50% contra entrega" → dos pagos). Cada pago tiene vencimiento, estado (pendiente / pagado / anulado), fecha de pago, método y referencia o nº de factura. Avisa si los pagos no suman el monto del contrato y marca los pagos **cobrados con retraso** (con un resumen de cuántos y la media de días), para ver qué clientes suelen pagar tarde.
- **Exportar a CSV** (todos los pagos o los de un cliente) para llevarlos a una herramienta contable. Elige el separador: coma, o punto y coma para abrirlo en Excel en español.
- **KPIs:** clientes en curso, en onboarding, por cobrar y pagos vencidos, más una tarjeta por estado que filtra la tabla. "Por cobrar" y "Pagos vencidos" se despliegan para ver qué cliente debe cuánto.
- **Varias monedas:** los importes nunca se mezclan; cada total se muestra en su moneda, con su **código ISO** delante en las pantallas internas (`CLP 1.500.000`, `PEN 2,500.00`, `USD 1,479`) para que `$` no sea ambiguo. Lo que ve el cliente (propuesta, documentos, email) usa el símbolo local. Debajo aparece un equivalente **aproximado en USD** con el tipo de cambio del día (servicio público open.er-api.com, consultado desde el servidor y guardado 6 horas). Es solo orientativo: lo que va a contabilidad y al CSV son los importes en su moneda.

---

## Propuestas: formato y branding

Las dos propuestas (la de plantilla del Panel de Consultor y la personalizada del Agente 4.2) comparten formato:

- **Membrete:** logo, nombre y datos de la agencia; "Preparada para" con empresa, contacto, email y teléfono; nº de propuesta, fecha y validez. **Firma** al final (cliente y agencia) y nota de confidencialidad.
- **Secciones numeradas** con una barra del color de la marca, recuadros destacados y salto de página antes de la inversión.
- **Inversión:** tabla Concepto · Detalle · Monto (moneda en la cabecera), agrupada por bloques con subtotales, y resumen subtotal → descuento → neto → **impuesto del país** → total. Los precios son **netos**: el impuesto se suma aparte (IVA 19% en Chile, IGV 18% en Perú, IVA 19% en Colombia, 16% en México, 21% en Argentina y España; sin impuesto para USD).
- **Cumplimiento regulatorio y accesibilidad** según el país (en Chile: Ley 19.628, Ley 19.799 y SII; en Perú: Ley 29733, Ley 27269 y SUNAT…) más WCAG 2.1 AA.
- Los datos de la agencia se rellenan en **Configuración** (`/configuracion`): nombre comercial, lema, logo (PNG/JPG/WebP/SVG hasta 300 KB), color de marca, razón social, identificador fiscal, dirección, contacto, quién firma, validez y nota de confidencialidad. Los campos vacíos no se muestran.
- **PDF:** desde "PDF" o "Abrir para imprimir", elige "Guardar como PDF". En **Chrome y Edge** el documento define su propio encabezado y pie (agencia, nº de propuesta y "Página X de Y"), así que no aparecen la fecha ni "about:blank" aunque la casilla "Encabezados y pies de página" esté marcada, y conserva los colores aunque "Gráficos de fondo" esté desmarcado. En otros navegadores, desmarca esa casilla a mano.
- **Vista para imprimir:** `/propuesta/<id del lead>` muestra la propuesta personalizada sola en la página (sin la interfaz), lista para imprimir o guardar como PDF.

---

## Puesta en marcha

### Requisitos

- Docker y Docker Compose
- Node.js 20 o superior
- Python 3, para los scripts (solo usa la biblioteca estándar)
- Un proyecto de Supabase, claves de Tavily y, de forma opcional, Google Places
- Claude Code con sesión iniciada (`claude` → `/login`) para desarrollo; en producción, una clave de API de Anthropic

### 1. Variables de entorno

```bash
cp .env.example .env                              # claves para n8n y los scripts
cp dashboard/.env.local.example dashboard/.env.local   # claves del dashboard (solo servidor)
```

**Formato:** una variable por línea, `NOMBRE=valor`, **sin comillas, sin espacios alrededor del `=` y sin comentarios al final de la línea** (Docker los tomaría como parte del valor; los comentarios van en su propia línea con `#`). Tras editar `.env`, aplica los cambios con `docker compose up -d --force-recreate && ./scripts/n8n-setup.sh`; tras editar `dashboard/.env.local`, reinicia `npm run dev`.

| Variable | Dónde | Para qué |
|---|---|---|
| `MODO_CLAUDE` | `.env` | `desarrollo` (tu sesión de Claude Code) o `produccion` (clave de API) |
| `MOTOR_CLAUDE_TOKEN` | `.env` | Secreto entre n8n y el motor de agentes (`openssl rand -hex 24`) |
| `MOTOR_CLAUDE_URL` | `.env` | Dónde encuentra n8n al motor (`http://host.docker.internal:3200` en desarrollo) |
| `ANTHROPIC_API_KEY` | `.env.produccion` | **Solo producción.** Nunca en el `.env` de desarrollo (el motor avisa y la ignora) |
| `TAVILY_API_KEY` | `.env` | Búsqueda web del Investigador |
| `GOOGLE_PLACES_API_KEY` | `.env` | Prospectador (opcional; sin ella, el flujo 3 no se publica) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | ambos | Acceso a la base de datos |
| `N8N_ENCRYPTION_KEY` | `.env` | Cifrado de credenciales en n8n. Genérala con `openssl rand -hex 32` y **no la cambies nunca después** |
| `ADMIN_PASSWORD` | `dashboard/.env.local` | Login de consultor (mínimo 8 caracteres) |
| `N8N_WEBHOOK_AGENTE_*` | `dashboard/.env.local` | Opcional: URLs de los webhooks si n8n no corre en local |
| `MOTOR_CLAUDE_URL`, `MOTOR_CLAUDE_TOKEN` | `dashboard/.env.local` | Para los borradores de mensaje del CRM: el dashboard llama directo al motor (URL por defecto `http://127.0.0.1:3200`; el token es el mismo `MOTOR_CLAUDE_TOKEN` del `.env` raíz) |
| `NEXT_PUBLIC_URL_PUBLICA` | `dashboard/.env.local` | Opcional: URL pública del dashboard para los enlaces del survey que se envían a leads |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | `.env` | Opcional: correo del recordatorio diario del CRM (Gmail: `smtp.gmail.com`, `587` y una contraseña de aplicación; desde Docker el 465 puede no responder) |
| `RECORDATORIO_EMAIL_PARA`, `RECORDATORIO_EMAIL_DE`, `URL_DASHBOARD` | `.env` | Opcional: destinatario, remitente y enlace "Abrir el CRM" del recordatorio |
| `PROPUESTA_AUTO`, `PROPUESTA_AUTO_MAX_HORA` | `dashboard/.env.local` | Opcional: propuesta personalizada automática al recibir un diagnóstico de un prospecto ya existente en el CRM (activa por defecto; `0` la apaga; tope por hora, 10 por defecto) |
| `N8N_WEBHOOK_AVISO_PROPUESTA` | `dashboard/.env.local` | Opcional: webhook del aviso por correo «propuesta lista» (por defecto el n8n local) |

**Correo del recordatorio.** Con Gmail, `SMTP_PASSWORD` debe ser una [contraseña de aplicación](https://myaccount.google.com/apppasswords) (16 letras, requiere la verificación en 2 pasos), no la contraseña normal. Para usar una cuenta de tu propio dominio, cambia `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` y `SMTP_PASSWORD` por los de tu proveedor (y `RECORDATORIO_EMAIL_PARA` si quieres recibirlo en otra dirección) y aplica los cambios como se indica arriba.

### 2. Base de datos (Supabase)

- **Base nueva:** ejecuta [`supabase/esquema.sql`](supabase/esquema.sql) en el SQL Editor de Supabase. Crea el enum `estados_proyecto`, las tablas `Proyectos` y `diagnosticos_clientes`, los índices, el trigger de `updated_at` y los permisos.
- **Base existente:** aplica en orden los archivos de [`supabase/migraciones/`](supabase/migraciones/) que aún no tengas (cada uno se puede repetir sin problema). Por ahora: `2026-11-22_estados_ganado_perdido.sql`, `2026-11-22_crm_leads_actividades.sql`, `2026-11-22_clientes_pagos.sql`, `2026-11-22_propuesta_personalizada.sql`, `2026-11-22_agencia_branding.sql`, `2026-11-29_mensaje_ia.sql` y `2026-11-30_cuota_mensual.sql`.

| Tabla | Contenido |
|---|---|
| `Proyectos` (con mayúscula) | Un nicho por fila: `estado` (enum `pendiente` → `research_listo` → `copy_listo` → `leads_listos` → `propuesta_lista` → `construido`) y una columna `jsonb` por agente (`output_research` … `output_construccion`, `config_diagnostico`). |
| `leads` | Un negocio del embudo del CRM: origen, etapa, contacto, score y gancho del agente 3, próxima acción y valor. No se repite dentro de un proyecto (`clave_dedupe`: teléfono > dominio web > nombre). |
| `clientes` | Un lead ganado: contrato (alcance, monto, condiciones), estado, datos fiscales, lista de onboarding (`jsonb`) y sus entregables del Agente 5.3 (`construccion`). |
| `pagos` | Hitos de cobro de cada cliente: monto, vencimiento, estado, fecha de pago, método y referencia. |
| `agencia` | Una sola fila con los datos y el branding de la agencia (membrete y firma de las propuestas). |
| `actividades` | Historial de cada lead: WhatsApp, llamadas, notas, reuniones, cambios de etapa, importaciones. |
| `diagnosticos_clientes` | Un diagnóstico enviado desde el survey: datos de contacto, respuestas, desglose y precio, estado (`nuevo`, `en_revision`, `propuesta_enviada`, `ganado`, `perdido`, `cerrado`), notas y los 5 documentos. Se borra en cascada con su proyecto. |

La app usa la clave `service_role` y solo desde el servidor. Si cambias los estados de diagnóstico, actualiza a la vez el `CHECK` de la tabla y `ESTADOS_DIAGNOSTICO` en `dashboard/src/lib/diagnostico/tipos.ts`.

### 3. n8n y los agentes

```bash
cd motor-claude && npm install && npm run dev   # motor de agentes en :3200 (déjalo corriendo)
docker compose up -d --force-recreate   # n8n en http://localhost:5678 (--force-recreate tras editar .env)
./scripts/n8n-setup.sh                  # crea las credenciales desde .env, importa y publica los flujos
```

El script se puede ejecutar varias veces sin problema. Vuelve a ejecutarlo cada vez que edites un flujo; los prompts los lee el motor en cada llamada, así que basta con guardar el `.md`. **Producción:** `docker compose --profile produccion up -d` levanta el motor en un contenedor con la clave de `.env.produccion`, y `MOTOR_CLAUDE_URL=http://motor-claude:3200` antes del setup. Si están las variables `SMTP_*`, también crea la credencial de correo y activa el recordatorio diario del CRM; tu email se inserta dentro del contenedor y nunca queda escrito en el repositorio.

### 4. Dashboard

```bash
cd dashboard
npm install
npm run dev        # http://127.0.0.1:3100
```

Entra con `ADMIN_PASSWORD`, crea un proyecto con su nicho y ejecuta los agentes en orden desde las tarjetas o desde la consola (`/research`, `/copy`, `/prospectar`, `/propuesta`, `/construir`, `/diagnostico`; `/ayuda` lista todos los comandos).

### Producción

Para publicar en un servidor propio (dominio, HTTPS, Docker, respaldos, checklist y pruebas) sigue [`docs/PRODUCCION.md`](docs/PRODUCCION.md). En resumen: `docker-compose.produccion.yml` añade el dashboard y Caddy y cierra los puertos de n8n y del motor; `deploy/Caddyfile` configura el proxy; `scripts/respaldo.sh` copia lo que no está en git.

### Ejecutar un agente sin el dashboard

```bash
curl -X POST http://localhost:5678/webhook/agente-investigador \
  -H 'Content-Type: application/json' -d '{"proyecto_id": 1}'
```

El webhook responde `200` con el resultado del agente, o `{ ok: false, error }` con código 400, 404, 409, 422 o 502.

---

## Estructura del repositorio

```
prompts/NN_<rol>.md          Prompts de sistema de cada agente (fuente de verdad)
flujo_agente_N.json          Flujos de n8n importables (uno por agente; 4_2, 5_2, 5_3 = sub-agentes)
flujo_recordatorio_crm.json  Email diario con cobros pendientes y seguimientos del CRM (opcional)
flujo_aviso_propuesta.json   Aviso por correo «propuesta lista para revisar» (opcional, requiere SMTP)
flujo_cadencia_crm.json      Cierre diario de leads sin respuesta tras 3 contactos, con correo resumen (opcional, requiere SMTP)
flujo_informe_semanal.json   Informe semanal del CRM por correo, los lunes 8:15 (opcional, requiere SMTP)
scripts/n8n-setup.sh         Credenciales + importación + publicación de flujos
motor-claude/                Motor de agentes (Claude Agent SDK): n8n le pide cada generación por HTTP
scripts/migrar-a-motor.py    Convirtió los nodos AI Agent de n8n en llamadas al motor (idempotente)
scripts/sync-prompts.py      Obsoleto para los flujos migrados (el motor lee los prompts en vivo)
exportar_construccion.py     Exporta los entregables del Agente 5 (o 5.3 con --cliente) a entregables/
docker-compose.yml           n8n local
supabase/esquema.sql         Esquema completo de la base de datos
supabase/migraciones/        Cambios a aplicar sobre una base existente
dashboard/                   App Next.js
  src/app/                   Páginas y API (Route Handlers)
  src/app/diagnostico/       (publico)/ survey · (consultor)/ panel
  src/components/            Dashboard, tarjetas, visores, diagnóstico
  src/lib/agentes.ts         Definición de los agentes (comando, columna, requisitos)
  src/lib/crm/               Tipos del CRM, teléfonos (móvil/fijo, WhatsApp) y anti-duplicados
  src/lib/clientes/          Tipos de clientes y pagos, hitos desde las condiciones, CSV
  src/lib/propuestas/        Agencia, impuesto y normativa por país, tabla de inversión, SLA (común a las dos propuestas)
  src/lib/diagnostico/       Config, precios, validación, documentos es/en
  src/lib/i18n/              Textos de la interfaz (es.ts / en.ts)
  src/lib/servidor/          Supabase, n8n y sesión (solo servidor)
  src/proxy.ts               Protección de rutas con la sesión de consultor
```

---

## Seguridad

- **Ningún secreto llega al navegador.** Todo el acceso a Supabase y n8n pasa por las rutas de la API del dashboard, con variables sin `NEXT_PUBLIC_`.
- **Login de consultor:** la contraseña solo existe en el servidor y la sesión es una cookie `httpOnly` firmada (HMAC) que dura 12 horas. Cambiar `ADMIN_PASSWORD` cierra todas las sesiones abiertas.
- **Rutas protegidas:** el dashboard (`/`), el CRM (`/crm`), los clientes (`/clientes`), la configuración (`/configuracion`), el Panel de Consultor y sus APIs requieren sesión. Solo son públicos el survey, su configuración y el envío de respuestas.
- **Survey público:** valida los datos en el servidor, recalcula el precio, incluye un campo trampa contra bots y nunca expone el research ni la propuesta.
- **Documentos:** se renderizan como elementos React, nunca como HTML crudo, porque contienen texto escrito por visitantes.
- **Archivos fuera del repositorio:** `.env`, `dashboard/.env.local` y `entregables/` están en `.gitignore`.
- **n8n:** solo escucha en `127.0.0.1`.

---

## Solución de problemas

| Síntoma | Causa y solución |
|---|---|
| El webhook de un agente responde 404 | El flujo no está publicado (importar un flujo lo desactiva). Ejecuta `./scripts/n8n-setup.sh`. |
| `Could not find the table 'public.leads'` u otra tabla | Falta aplicar una migración de `supabase/migraciones/` en el SQL Editor de Supabase. |
| `permission denied for table …` | Falta el `GRANT … TO service_role` de esa tabla (está al final de cada migración y de `esquema.sql`). |
| Al guardar un estado, Supabase lo rechaza (`…_check`) | El `CHECK` de la tabla no incluye ese valor: aplica la migración correspondiente. Las listas de estados del código y de la base deben coincidir. |
| El email del recordatorio se queda colgado (`connection timed out`) | Problema de MTU entre Docker y WSL: la red de `docker-compose.yml` usa MTU 1400 para evitarlo. Si cambiaste la red, ejecuta `docker compose down && docker compose up -d`. |
| Gmail responde `535 Username and Password not accepted` | `SMTP_USER` debe ser la dirección completa y `SMTP_PASSWORD` una contraseña de aplicación (no la normal). |
| Variables de `.env` que n8n no ve | El contenedor no se recreó: `docker compose up -d --force-recreate`. |
| El dashboard redirige siempre a `/login` | La sesión caducó (dura 12 horas) o cambió `ADMIN_PASSWORD`. Vuelve a entrar. |
| En desarrollo aparece un aviso de hidratación con atributos como `cz-shortcut-listen` | Lo añade una extensión del navegador (p. ej. ColorZilla), no la app. El `<body>` ya lo ignora; si aparece en otro elemento, prueba en una ventana sin extensiones. |
| El puerto 3000 está ocupado | El dashboard usa el 3100 a propósito (`npm run dev` → http://127.0.0.1:3100). |

---

## Hoja de ruta

- [x] Pipeline de 5 agentes + configurador del diagnóstico (5.2), bilingüe
- [x] Herramienta de Diagnóstico y Preventa (survey + Panel de Consultor)
- [x] CRM fases 1 y 2 (embudo, ficha, historial, survey ↔ lead, recordatorio diario)
- [ ] **Fase 1.5 – Enriquecimiento:** obtener email, WhatsApp y redes desde la web de cada lead (Google Places no da emails)
- [ ] **Despliegue:** publicar el dashboard para que el enlace del survey funcione fuera del equipo local (`NEXT_PUBLIC_URL_PUBLICA`)
- [x] **Fase 3.1 – Clientes:** del lead ganado al cliente, onboarding y pagos por hitos con exportación a CSV
- [x] **Fase 3.2 – Propuesta personalizada con IA (agente 4.2):** desde el lead del CRM, con su web, diagnóstico, notas y contrato; convive con la de plantilla
- [x] **Fase 3.3 – Construcción por cliente (agente 5.3):** landing para los clientes del negocio y flujo n8n con los módulos contratados
- [ ] **Fase 3.4 – Piloto y KPIs:** seguimiento semanal e informe mensual en PDF (más adelante, portal del cliente)

---

## Convenciones para desarrollar

- **Idioma:** los prompts, los campos JSON y el código del dominio están en español. La interfaz es bilingüe y cada texto nuevo va en `es.ts` y en `en.ts`; si falta una clave en inglés, `tsc` falla.
- **Prompts:** cada uno tiene las secciones `# ROL`, `# HERRAMIENTAS DISPONIBLES`, `# INSTRUCCIONES` y `# FORMATO DE SALIDA (STRICT JSON)`.
- **Salida de los agentes:** devuelven **solo JSON** (sin texto ni bloques de código markdown). El esquema JSON de cada prompt es el contrato con el siguiente agente; si cambias un campo, actualiza también a quien lo lee.
- **Editar un prompt:** modifica el `.md` y listo: el motor lo lee en cada llamada.
- **Agentes genéricos:** ningún agente debe tener un nicho fijo. Leen las particularidades del nicho (país, moneda, ley) desde los datos.
- **Next.js 16:** antes de usar una API, revisa `dashboard/AGENTS.md`. Antes de compilar, ejecuta:

  ```bash
  cd dashboard && npx next typegen && npx tsc --noEmit && npm run lint
  ```

`CLAUDE.md` contiene la referencia técnica detallada para trabajar en el proyecto con Claude Code.
