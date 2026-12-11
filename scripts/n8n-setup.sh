#!/usr/bin/env bash
# Crea las credenciales de n8n a partir del .env e importa los flujos del repo.
# Es idempotente: se puede volver a ejecutar tras cambiar una clave o un flujo.
# Requiere el contenedor levantado: docker compose up -d
set -euo pipefail
cd "$(dirname "$0")/.."

SERVICE=n8n
FLUJOS=(flujo_agente_1.json flujo_agente_2.json flujo_agente_3.json flujo_agente_4.json flujo_agente_4_2.json flujo_agente_5.json flujo_agente_5_2.json flujo_agente_5_3.json flujo_mensualidades_diarias.json)

if ! docker compose ps --status running --services | grep -qx "$SERVICE"; then
  echo "El contenedor de n8n no está corriendo. Ejecuta primero: docker compose up -d" >&2
  exit 1
fi

# 1) Comprobar que el contenedor ve todas las variables necesarias (sin mostrarlas).
faltan=$(docker compose exec -T "$SERVICE" sh -c '
  for v in MOTOR_CLAUDE_TOKEN TAVILY_API_KEY SUPABASE_URL SUPABASE_SERVICE_ROLE_KEY N8N_ENCRYPTION_KEY; do
    eval "val=\${$v:-}"; [ -z "$val" ] && printf "%s " "$v"
  done; true')
if [ -n "$faltan" ]; then
  echo "Faltan valores en .env: $faltan" >&2
  echo "Rellénalos y recrea el contenedor (docker compose up -d --force-recreate) antes de repetir." >&2
  exit 1
fi

# Claude se llama a través del motor (motor-claude/, Claude Agent SDK). En desarrollo el motor usa la
# sesión de Claude Code del desarrollador: ANTHROPIC_API_KEY no debe estar en .env (va en .env.produccion).
if docker compose exec -T "$SERVICE" sh -c '[ -n "${ANTHROPIC_API_KEY:-}" ] && [ "${MODO_CLAUDE:-desarrollo}" = desarrollo ]'; then
  echo "⚠ AVISO: ANTHROPIC_API_KEY está en .env con MODO_CLAUDE=desarrollo. En desarrollo se usa tu sesión de Claude Code;"
  echo "  mueve la clave a .env.produccion (no se usa aquí, pero no debería estar en el .env de desarrollo)."
fi

# 2) Credenciales: el JSON se genera DENTRO del contenedor desde sus variables de
#    entorno, así las claves nunca se escriben en archivos del repo.
#    Los IDs coinciden con los que referencian los flujos.
echo "→ Creando credenciales (Motor Claude, Tavily, Supabase, Google Places, SMTP)..."
docker compose exec -T "$SERVICE" sh -c '
  node -e "
    const e = process.env;
    const creds = [
      // Motor de agentes: n8n lo llama con este Bearer (debe coincidir con MOTOR_CLAUDE_TOKEN del motor).
      { id: \"credMotorClaude1\", name: \"Motor Claude\", type: \"httpHeaderAuth\",
        data: { name: \"Authorization\", value: \"Bearer \" + e.MOTOR_CLAUDE_TOKEN } },
      { id: \"credTavily000001\", name: \"Tavily\", type: \"httpHeaderAuth\",
        data: { name: \"Authorization\", value: \"Bearer \" + e.TAVILY_API_KEY } },
      { id: \"credSupabase0001\", name: \"Supabase\", type: \"supabaseApi\",
        data: { host: e.SUPABASE_URL, serviceRole: e.SUPABASE_SERVICE_ROLE_KEY } },
    ];
    // Opcional: solo la usa el Agente 3 (fuente places). Sin ella, el resto funciona igual.
    if (e.GOOGLE_PLACES_API_KEY) {
      creds.push({ id: \"credGooglePlace1\", name: \"Google Places\", type: \"httpHeaderAuth\",
        data: { name: \"X-Goog-Api-Key\", value: e.GOOGLE_PLACES_API_KEY } });
    } else {
      console.error(\"⚠ GOOGLE_PLACES_API_KEY vacía: no se crea la credencial Google Places (Agente 3 dará 502).\");
    }
    // Opcional: correo para el recordatorio diario del CRM (Gmail: smtp.gmail.com, 587 y una contraseña de aplicación).
    // 465 = TLS directo; cualquier otro puerto usa STARTTLS (desde Docker, el 465 de Gmail puede no responder).
    if (e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASSWORD) {
      const port = Number(e.SMTP_PORT || 465);
      creds.push({ id: \"credSmtp00000001\", name: \"SMTP\", type: \"smtp\",
        data: { host: e.SMTP_HOST, port, user: e.SMTP_USER, password: e.SMTP_PASSWORD, secure: port === 465 } });
    } else {
      console.error(\"⚠ SMTP_HOST/SMTP_USER/SMTP_PASSWORD vacías: no se crea la credencial SMTP (sin recordatorio diario del CRM).\");
    }
    require(\"fs\").writeFileSync(\"/tmp/creds.json\", JSON.stringify(creds), { mode: 0o600 });
  " &&
  n8n import:credentials --input=/tmp/creds.json; rc=$?; rm -f /tmp/creds.json; exit $rc'

# 3) Flujos. Los nodos de agente llaman a __MOTOR_CLAUDE_URL__/ejecutar: la URL se sustituye DENTRO del
#    contenedor (desarrollo: el motor corre en WSL → http://host.docker.internal:3200; producción: el
#    servicio motor-claude de docker compose → http://motor-claude:3200). Los prompts los lee el motor.
python3 scripts/sync-prompts.py
for f in "${FLUJOS[@]}"; do
  echo "→ Importando $f..."
  docker compose exec -T -e FLUJO="$f" "$SERVICE" sh -c '
    node -e "
      const e = process.env, fs = require(\"fs\");
      const url = (e.MOTOR_CLAUDE_URL || \"http://host.docker.internal:3200\").replace(/\/$/, \"\");
      const t = fs.readFileSync(\"/workspace/\" + e.FLUJO, \"utf8\").split(\"__MOTOR_CLAUDE_URL__\").join(url);
      fs.writeFileSync(\"/tmp/flujo.json\", t, { mode: 0o600 });
    " &&
    n8n import:workflow --input=/tmp/flujo.json; rc=$?; rm -f /tmp/flujo.json; exit $rc'
done

# 4) Importar desactiva el flujo: se vuelve a publicar para que su webhook de producción funcione.
for f in "${FLUJOS[@]}"; do
  id=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["id"])' "$f")
  echo "→ Publicando $id..."
  docker compose exec -T "$SERVICE" n8n publish:workflow --id="$id" | grep -v "license SDK" || true
done

# 5) Flujos de correo del CRM (opcionales, requieren SMTP): recordatorio diario y aviso "propuesta lista para
#    revisar". Destinatario: RECORDATORIO_EMAIL_PARA o, si está vacío, SMTP_USER. Tu email y la URL del
#    dashboard se sustituyen DENTRO del contenedor desde .env, así nunca quedan escritos en archivos del repo.
if docker compose exec -T "$SERVICE" sh -c '[ -n "${SMTP_HOST:-}" ] && [ -n "${SMTP_USER:-}" ] && [ -n "${SMTP_PASSWORD:-}" ]'; then
  for par in "flujo_recordatorio_crm.json:crmRecordatori01" "flujo_aviso_propuesta.json:avisoPropuesta01" "flujo_cadencia_crm.json:crmCadenciaDia01" "flujo_informe_semanal.json:informeSemanal01"; do
    f="${par%%:*}"; id="${par##*:}"
    echo "→ Importando $f..."
    docker compose exec -T -e FLUJO="$f" "$SERVICE" sh -c '
      node -e "
        const e = process.env, fs = require(\"fs\");
        let t = fs.readFileSync(\"/workspace/\" + e.FLUJO, \"utf8\");
        const v = {
          __URL_DASHBOARD__: (e.URL_DASHBOARD || \"http://127.0.0.1:3100\").replace(/\\/$/, \"\"),
          __RECORDATORIO_EMAIL_PARA__: e.RECORDATORIO_EMAIL_PARA || e.SMTP_USER,
          __RECORDATORIO_EMAIL_DE__: e.RECORDATORIO_EMAIL_DE || e.SMTP_USER,
        };
        for (const [k, x] of Object.entries(v)) t = t.split(k).join(JSON.stringify(x).slice(1, -1));
        fs.writeFileSync(\"/tmp/correo.json\", t, { mode: 0o600 });
      " &&
      n8n import:workflow --input=/tmp/correo.json; rc=$?; rm -f /tmp/correo.json; exit $rc'
    docker compose exec -T "$SERVICE" n8n publish:workflow --id="$id" | grep -v "license SDK" || true
  done
else
  echo "⚠ Falta SMTP_HOST, SMTP_USER o SMTP_PASSWORD en .env: no se importan el recordatorio diario del CRM, el aviso de propuesta lista, la cadencia de cierre por falta de respuesta ni el informe semanal."
fi

echo "✓ Listo. Abre http://localhost:5678"
