#!/usr/bin/env bash
# Crea las credenciales de n8n a partir del .env e importa los flujos del repo.
# Es idempotente: se puede volver a ejecutar tras cambiar una clave o un flujo.
# Requiere el contenedor levantado: docker compose up -d
set -euo pipefail
cd "$(dirname "$0")/.."

SERVICE=n8n
FLUJOS=(flujo_agente_1.json flujo_agente_2.json flujo_agente_3.json flujo_agente_4.json flujo_agente_5.json flujo_agente_5_2.json)

if ! docker compose ps --status running --services | grep -qx "$SERVICE"; then
  echo "El contenedor de n8n no está corriendo. Ejecuta primero: docker compose up -d" >&2
  exit 1
fi

# 1) Comprobar que el contenedor ve todas las variables necesarias (sin mostrarlas).
faltan=$(docker compose exec -T "$SERVICE" sh -c '
  for v in ANTHROPIC_API_KEY TAVILY_API_KEY SUPABASE_URL SUPABASE_SERVICE_ROLE_KEY N8N_ENCRYPTION_KEY; do
    eval "val=\${$v:-}"; [ -z "$val" ] && printf "%s " "$v"
  done; true')
if [ -n "$faltan" ]; then
  echo "Faltan valores en .env: $faltan" >&2
  echo "Rellénalos y recrea el contenedor (docker compose up -d --force-recreate) antes de repetir." >&2
  exit 1
fi

# 2) Credenciales: el JSON se genera DENTRO del contenedor desde sus variables de
#    entorno, así las claves nunca se escriben en archivos del repo.
#    Los IDs coinciden con los que referencian los flujos.
echo "→ Creando credenciales (Anthropic, Tavily, Supabase, Google Places)..."
docker compose exec -T "$SERVICE" sh -c '
  node -e "
    const e = process.env;
    const creds = [
      { id: \"credAnthropic001\", name: \"Anthropic\", type: \"anthropicApi\",
        data: { apiKey: e.ANTHROPIC_API_KEY } },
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
    require(\"fs\").writeFileSync(\"/tmp/creds.json\", JSON.stringify(creds), { mode: 0o600 });
  " &&
  n8n import:credentials --input=/tmp/creds.json; rc=$?; rm -f /tmp/creds.json; exit $rc'

# 3) Flujos: primero se copian los prompts/*.md a su flujo, luego se importan.
python3 scripts/sync-prompts.py
for f in "${FLUJOS[@]}"; do
  echo "→ Importando $f..."
  docker compose exec -T "$SERVICE" n8n import:workflow --input="/workspace/$f"
done

# 4) Importar desactiva el flujo: se vuelve a publicar para que su webhook de producción funcione.
for f in "${FLUJOS[@]}"; do
  id=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["id"])' "$f")
  echo "→ Publicando $id..."
  docker compose exec -T "$SERVICE" n8n publish:workflow --id="$id" | grep -v "license SDK" || true
done

echo "✓ Listo. Abre http://localhost:5678"
