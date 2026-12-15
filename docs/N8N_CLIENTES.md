# n8n de los clientes

Dónde corren los flujos de automatización que el agente 5.3 entrega a cada negocio (captación por formulario, recordatorios, seguimiento, reseñas, reactivación). Es un segundo n8n, **separado del de la agencia**, en el mismo servidor.

## Por qué separado

| | n8n de la agencia | n8n de clientes |
|---|---|---|
| Para qué | agentes, CRM, informes, mensualidades | flujos de los negocios clientes |
| Variables de entorno | `.env` completo (Supabase, Tavily, motor) | solo lo mínimo; **no lee `.env`** |
| Clave de cifrado | `N8N_ENCRYPTION_KEY` | `N8N_CLIENTES_ENCRYPTION_KEY` (otra) |
| Webhooks desde internet | bloqueados por Caddy | **públicos** (solo POST a `/webhook/*`) |
| Editor | `https://n8n.<dominio>` | solo por túnel SSH (`127.0.0.1:5679`) |
| Ejecuciones guardadas | las de siempre | solo las fallidas, 7 días (llevan datos de clientes finales) |

Así un flujo de cliente, o un fallo en él, nunca toca las claves de la agencia, y los formularios públicos no abren el n8n interno.

## Puesta en marcha

En `.env`: `COMPOSE_PROFILES=produccion,clientes`, `DOMINIO_FLUJOS=flujos.eje-operativo.cl` (registro DNS `A` hacia el servidor), `N8N_CLIENTES_ENCRYPTION_KEY=$(openssl rand -hex 32)` (guárdala aparte; no se cambia después) y, opcional, `ALERTA_CLIENTES_EMAIL_PARA`. Después:

```bash
docker compose up -d
./scripts/n8n-clientes-setup.sh      # credencial SMTP + flujo «Clientes - Aviso de error en un flujo»
ssh -L 5679:127.0.0.1:5679 usuario@servidor   # y abrir http://localhost:5679 (la primera vez, crear la cuenta de propietario)
```

## Alta de un cliente

1. En Malla AI, ejecutar el agente 5.3 (o `python3 exportar_construccion.py --cliente <uuid>`). Seguir las `instrucciones_despliegue` que entrega.
2. Entrar al editor por túnel, importar `flujo_operativo_n8n.json`.
3. Crear las credenciales **con las cuentas del negocio** (Google Sheets, WhatsApp Business Cloud: número verificado, plantillas aprobadas por Meta, medio de pago en Meta). Nombrarlas con el negocio.
4. Ajustes del flujo → «Flujo de error» → «Clientes - Aviso de error en un flujo».
5. Completar los `PENDIENTE: …` del nodo «Configuración del negocio», probar con la URL de prueba, publicar.
6. En la landing, reemplazar `WEBHOOK_URL_AQUI` por `https://<DOMINIO_FLUJOS>/webhook/<path del flujo>`. Cada flujo lleva un `path` único (`<negocio>-<6 hex>`) y limita el origen (CORS) a la web del negocio.

## Límites conocidos

- **Un formulario público puede recibir spam.** El flujo valida el teléfono y el nombre antes de gastar mensajes de WhatsApp, y Caddy limita el tamaño; no hay límite por IP (Caddy estándar no lo trae). Si aparece abuso, añadir un CAPTCHA a la landing o el módulo de rate limit de Caddy.
- **Datos de clientes finales de cada negocio** pasan por este servidor: antes de operar con clínicas hace falta el contrato de tratamiento de datos (Ley 19.628 / 21.719).
- **Licencia de n8n (Sustainable Use):** se permite ejecutar flujos de clientes en tu servidor si ellos no acceden a n8n; confirmar con license@n8n.io antes de cobrar una mensualidad por esto.
- Se cobra hoy la automatización como pago único: alojarla exige una cuota mensual de mantenimiento (aún sin definir en el catálogo).
- Recordatorios de reservas hechas con HablaHora salen de HablaHora, no de este n8n.
- Respaldos: `scripts/respaldo.sh` incluye el volumen `n8n_clientes_data`.
