#!/usr/bin/env bash
# Prepara el n8n de los CLIENTES (servicio n8n-clientes, perfil «clientes»): crea la credencial SMTP para los avisos
# de error e importa el flujo de aviso (id clientesAlertaErr01). Los flujos de cada cliente NO se importan aquí:
# los entrega el agente 5.3 y se importan a mano desde el editor (por túnel SSH), ver docs/N8N_CLIENTES.md.
# Idempotente. Requiere: docker compose up -d (con COMPOSE_PROFILES que incluya «clientes»).
set -euo pipefail
cd "$(dirname "$0")/.."
SERVICE=n8n-clientes

if ! docker compose ps --status running --services | grep -qx "$SERVICE"; then
  echo "El contenedor $SERVICE no está corriendo. Ponlo en COMPOSE_PROFILES (produccion,clientes) y ejecuta: docker compose up -d" >&2
  exit 1
fi

if ! docker compose exec -T "$SERVICE" sh -c '[ -n "${SMTP_HOST:-}" ] && [ -n "${SMTP_USER:-}" ] && [ -n "${SMTP_PASSWORD:-}" ]'; then
  echo "⚠ Falta SMTP_HOST, SMTP_USER o SMTP_PASSWORD en .env: no se importa el aviso de errores (los fallos solo se verán en el editor)."
  exit 0
fi

echo "→ Creando la credencial SMTP..."
docker compose exec -T "$SERVICE" sh -c '
  node -e "
    const e = process.env, port = Number(e.SMTP_PORT || 465);
    const creds = [{ id: \"credSmtp00000001\", name: \"SMTP\", type: \"smtp\",
      data: { host: e.SMTP_HOST, port, user: e.SMTP_USER, password: e.SMTP_PASSWORD, secure: port === 465 } }];
    require(\"fs\").writeFileSync(\"/tmp/creds.json\", JSON.stringify(creds), { mode: 0o600 });
  " &&
  n8n import:credentials --input=/tmp/creds.json; rc=$?; rm -f /tmp/creds.json; exit $rc'

echo "→ Importando flujo_clientes_alerta_errores.json..."
docker compose exec -T "$SERVICE" sh -c '
  node -e "
    const e = process.env, fs = require(\"fs\");
    let t = fs.readFileSync(\"/workspace/flujo_clientes_alerta_errores.json\", \"utf8\");
    const v = { __ALERTA_EMAIL_PARA__: e.ALERTA_CLIENTES_EMAIL_PARA || e.SMTP_USER, __ALERTA_EMAIL_DE__: e.SMTP_USER };
    for (const [k, x] of Object.entries(v)) t = t.split(k).join(JSON.stringify(x).slice(1, -1));
    fs.writeFileSync(\"/tmp/alerta.json\", t, { mode: 0o600 });
  " &&
  n8n import:workflow --input=/tmp/alerta.json; rc=$?; rm -f /tmp/alerta.json; exit $rc'
docker compose exec -T "$SERVICE" n8n publish:workflow --id=clientesAlertaErr01 | grep -v "license SDK" || true

echo "✓ Listo. Editor por túnel: ssh -L 5679:127.0.0.1:5679 usuario@servidor  →  http://localhost:5679"
echo "  En cada flujo de cliente: Ajustes → «Flujo de error» → «Clientes - Aviso de error en un flujo»."
