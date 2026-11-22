#!/usr/bin/env python3
"""Exporta los entregables del Agente 5 (Constructor) a archivos listos para usar.

Lee `output_construccion` del proyecto en Supabase y escribe en entregables/proyecto_<id>/:
  - index.html                 ← landing_html
  - flujo_operativo_n8n.json   ← n8n_workflow_json (importable en n8n)
  - LEEME.md                   ← instrucciones de despliegue y avisos de control de calidad

Uso:  python3 exportar_construccion.py <proyecto_id>
Credenciales: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY desde el .env de la raíz del repo.
Solo usa la biblioteca estándar de Python (no requiere pip install).
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

RAIZ = os.path.dirname(os.path.abspath(__file__))
TABLA = "Proyectos"


def cargar_env(ruta):
    """Lee KEY=VALOR del .env sin pisar variables ya definidas en el entorno."""
    if not os.path.exists(ruta):
        return
    with open(ruta, encoding="utf-8") as f:
        for linea in f:
            linea = linea.strip()
            if not linea or linea.startswith("#") or "=" not in linea:
                continue
            clave, valor = linea.split("=", 1)
            os.environ.setdefault(clave.strip(), valor.strip().strip('"').strip("'"))


def leer_construccion(proyecto_id):
    url_base = os.environ.get("SUPABASE_URL", "").rstrip("/")
    clave = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url_base or not clave:
        sys.exit("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env")

    consulta = urllib.parse.urlencode({
        "select": "id,nicho_objetivo,estado,output_construccion",
        "id": f"eq.{proyecto_id}",
    })
    req = urllib.request.Request(
        f"{url_base}/rest/v1/{urllib.parse.quote(TABLA)}?{consulta}",
        headers={"apikey": clave, "Authorization": f"Bearer {clave}"},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            filas = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Supabase respondió {e.code}: {e.read().decode('utf-8', 'replace')[:300]}")
    except urllib.error.URLError as e:
        sys.exit(f"No se pudo conectar a Supabase: {e.reason}")

    if not filas:
        sys.exit(f"No existe el proyecto {proyecto_id} en la tabla {TABLA}.")
    fila = filas[0]
    construccion = fila.get("output_construccion")
    if isinstance(construccion, str):  # por si la columna se guardó como texto
        construccion = json.loads(construccion)
    if not construccion:
        sys.exit(f"El proyecto {proyecto_id} (estado: {fila.get('estado')}) no tiene output_construccion. "
                 "Ejecuta primero el Agente 5 (POST /webhook/agente-constructor).")
    return fila, construccion


def main():
    if len(sys.argv) != 2 or not sys.argv[1].isdigit() or int(sys.argv[1]) <= 0:
        sys.exit("Uso: python3 exportar_construccion.py <proyecto_id>")
    proyecto_id = int(sys.argv[1])

    cargar_env(os.path.join(RAIZ, ".env"))
    fila, c = leer_construccion(proyecto_id)

    html = c.get("landing_html")
    flujo = c.get("n8n_workflow_json")
    if isinstance(flujo, str):
        flujo = json.loads(flujo)
    if not isinstance(html, str) or not html.strip():
        sys.exit("output_construccion no tiene 'landing_html'.")
    if not isinstance(flujo, dict) or "nodes" not in flujo:
        sys.exit("output_construccion no tiene un 'n8n_workflow_json' válido.")

    # Mismo criterio que el Agente 5: executionOrder v1 siempre (cubre construcciones anteriores
    # a esa regla). La zona horaria no se puede deducir aquí: si falta, se avisa.
    avisos = list((c.get("control_calidad") or {}).get("avisos") or [])
    flujo["settings"] = {**(flujo.get("settings") or {}), "executionOrder": "v1"}
    if not flujo["settings"].get("timezone"):
        aviso_tz = ("El flujo no define settings.timezone: usará la zona horaria del servidor n8n del cliente. "
                    "Relanza el Agente 5 con \"forzar\": true o añádela al importar.")
        if not any("timezone" in a for a in avisos):
            avisos.append(aviso_tz)

    destino = os.path.join(RAIZ, "entregables", f"proyecto_{proyecto_id}")
    os.makedirs(destino, exist_ok=True)

    with open(os.path.join(destino, "index.html"), "w", encoding="utf-8") as f:
        f.write(html)
    with open(os.path.join(destino, "flujo_operativo_n8n.json"), "w", encoding="utf-8") as f:
        json.dump(flujo, f, ensure_ascii=False, indent=2)

    resumen = c.get("resumen_construccion") or {}
    leeme = [
        f"# Entregables del proyecto {proyecto_id}",
        "",
        f"Nicho: {fila.get('nicho_objetivo') or '(sin nicho)'}",
        "",
        "## Archivos",
        "- `index.html`: landing page. Antes de publicarla, reemplaza `WEBHOOK_URL_AQUI` por la URL del webhook del flujo.",
        "- `flujo_operativo_n8n.json`: impórtalo en n8n (menú ⋯ → Import from file) y configura las credenciales que indican sus notas.",
        "",
        "## Instrucciones de despliegue",
        resumen.get("instrucciones_despliegue") or "(no incluidas)",
    ]
    if avisos:
        leeme += ["", "## Avisos del control de calidad (revisar antes de entregar)"] + [f"- {a}" for a in avisos]
    with open(os.path.join(destino, "LEEME.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(leeme) + "\n")

    print(f"✓ Entregables del proyecto {proyecto_id} en {os.path.relpath(destino, RAIZ)}/")
    print(f"  - index.html ({len(html):,} caracteres)")
    print(f"  - flujo_operativo_n8n.json ({len(flujo.get('nodes', []))} nodos)")
    print("  - LEEME.md")
    if avisos:
        print(f"  ⚠ {len(avisos)} aviso(s) de control de calidad; ver LEEME.md")


if __name__ == "__main__":
    main()
