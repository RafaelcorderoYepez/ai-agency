#!/usr/bin/env bash
# Respaldo de lo que NO está en git: el volumen de n8n (base de datos con credenciales cifradas, flujos y
# ejecuciones) y, si defines SUPABASE_DB_URL en .env, un volcado de la base de datos de Supabase (esquema public).
#   ./scripts/respaldo.sh                       # copia en respaldos/ y borra las de más de 14 días
#   RESPALDO_DIAS=30 RESPALDO_DIR=/mnt/copias ./scripts/respaldo.sh
# Programarlo (cron, cada noche 3:30):  30 3 * * * cd /ruta/ai-agency && ./scripts/respaldo.sh >> respaldos/respaldo.log 2>&1
# OJO: las copias NO incluyen .env, .env.produccion ni dashboard/.env.produccion (son secretos). Guárdalos aparte en un
# gestor de contraseñas; sobre todo N8N_ENCRYPTION_KEY: sin ella, las credenciales de n8n respaldadas no se pueden leer.
# Y llévate las copias fuera del servidor (rclone, scp, almacenamiento de objetos): un respaldo en el mismo disco no sirve.
set -euo pipefail
cd "$(dirname "$0")/.."

DEST="${RESPALDO_DIR:-respaldos}"
DIAS="${RESPALDO_DIAS:-14}"
mkdir -p "$DEST"
chmod 700 "$DEST"
DEST_ABS="$(cd "$DEST" && pwd)"
ts="$(date +%Y%m%d-%H%M%S)"
umask 077

# 1) Volumen de n8n (el nombre lo antepone el proyecto de compose: <carpeta>_n8n_data).
vol="$(docker volume ls -q | grep -E '(^|_)n8n_data$' | head -1 || true)"
if [ -z "$vol" ]; then
  echo "✗ No encuentro el volumen n8n_data (¿se ha levantado n8n alguna vez?)." >&2
  exit 1
fi
# (el contenedor corre como root: al terminar, el archivo pasa a ser tuyo para poder moverlo y borrarlo)
docker run --rm -e UID_HOST="$(id -u)" -e GID_HOST="$(id -g)" -v "$vol":/datos:ro -v "$DEST_ABS":/destino alpine \
  sh -c "tar czf /destino/n8n_data-$ts.tar.gz -C /datos . && chown \"\$UID_HOST:\$GID_HOST\" /destino/n8n_data-$ts.tar.gz && chmod 600 /destino/n8n_data-$ts.tar.gz"
echo "✓ n8n: $DEST/n8n_data-$ts.tar.gz"

# 1b) n8n de los clientes (si existe el volumen; es opcional).
volc="$(docker volume ls -q | grep -E '(^|_)n8n_clientes_data$' | head -1 || true)"
if [ -n "$volc" ]; then
  docker run --rm -e UID_HOST="$(id -u)" -e GID_HOST="$(id -g)" -v "$volc":/datos:ro -v "$DEST_ABS":/destino alpine \
    sh -c "tar czf /destino/n8n_clientes_data-$ts.tar.gz -C /datos . && chown \"\$UID_HOST:\$GID_HOST\" /destino/n8n_clientes_data-$ts.tar.gz && chmod 600 /destino/n8n_clientes_data-$ts.tar.gz"
  echo "✓ n8n clientes: $DEST/n8n_clientes_data-$ts.tar.gz"
fi

# 2) Supabase (opcional). Cadena de conexión: Supabase → Project Settings → Database → Connection string (URI).
DB_URL="$(grep -E '^SUPABASE_DB_URL=' .env 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"'"'" || true)"
if [ -n "$DB_URL" ]; then
  DBURL="$DB_URL" docker run --rm -e DBURL postgres:17 sh -c 'pg_dump "$DBURL" --no-owner --schema=public' | gzip > "$DEST_ABS/supabase-$ts.sql.gz"
  echo "✓ Supabase: $DEST/supabase-$ts.sql.gz"
else
  echo "• Supabase: omitido (define SUPABASE_DB_URL en .env para incluirlo)."
fi

# 3) Rotación: borra copias antiguas.
find "$DEST_ABS" -maxdepth 1 \( -name 'n8n_data-*.tar.gz' -o -name 'n8n_clientes_data-*.tar.gz' -o -name 'supabase-*.sql.gz' \) -mtime +"$DIAS" -print -delete | sed 's/^/  borrada: /'
