#!/usr/bin/env python3
"""Exporta los entregables del Agente 5 (por nicho) o del Agente 5.3 (por cliente) a archivos listos para usar.

Lee `output_construccion` del proyecto (o `construccion` del cliente) en Supabase y escribe en
entregables/proyecto_<id>/ (o entregables/cliente_<nombre>/):
  - index.html                 ← landing_html (el Agente 5.3 la omite si el contrato no incluye web)
  - flujo_operativo_n8n.json   ← n8n_workflow_json (importable en n8n)
  - LEEME.md                   ← instrucciones de despliegue, módulos, configuración pendiente y avisos

Uso:  python3 exportar_construccion.py <proyecto_id>
      python3 exportar_construccion.py --cliente <cliente_uuid>
Credenciales: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY desde el .env de la raíz del repo.
Solo usa la biblioteca estándar de Python (no requiere pip install).
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import re
import unicodedata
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


def consultar(tabla, select, id_):
    url_base = os.environ.get("SUPABASE_URL", "").rstrip("/")
    clave = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url_base or not clave:
        sys.exit("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env")
    consulta = urllib.parse.urlencode({"select": select, "id": f"eq.{id_}"})
    req = urllib.request.Request(
        f"{url_base}/rest/v1/{urllib.parse.quote(tabla)}?{consulta}",
        headers={"apikey": clave, "Authorization": f"Bearer {clave}"},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Supabase respondió {e.code}: {e.read().decode('utf-8', 'replace')[:300]}")
    except urllib.error.URLError as e:
        sys.exit(f"No se pudo conectar a Supabase: {e.reason}")


def como_objeto(v):
    return json.loads(v) if isinstance(v, str) else v  # por si la columna se guardó como texto


def leer_construccion(proyecto_id):
    filas = consultar(TABLA, "id,nicho_objetivo,estado,output_construccion", proyecto_id)
    if not filas:
        sys.exit(f"No existe el proyecto {proyecto_id} en la tabla {TABLA}.")
    fila = filas[0]
    construccion = como_objeto(fila.get("output_construccion"))
    if not construccion:
        sys.exit(f"El proyecto {proyecto_id} (estado: {fila.get('estado')}) no tiene output_construccion. "
                 "Ejecuta primero el Agente 5 (POST /webhook/agente-constructor).")
    return fila, construccion


def leer_construccion_cliente(cliente_id):
    filas = consultar("clientes", "id,nombre_negocio,estado,construccion", cliente_id)
    if not filas:
        sys.exit(f"No existe el cliente {cliente_id}.")
    fila = filas[0]
    construccion = como_objeto(fila.get("construccion"))
    if not construccion:
        sys.exit(f"El cliente {fila.get('nombre_negocio')} no tiene entregables. Genéralos desde su ficha en "
                 "/clientes o con POST /webhook/agente-constructor-cliente.")
    return fila, construccion


def carpeta(nombre):
    s = unicodedata.normalize("NFD", nombre)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^A-Za-z0-9]+", "_", s).strip("_").lower() or "cliente"


def main():
    uso = "Uso: python3 exportar_construccion.py <proyecto_id>  |  python3 exportar_construccion.py --cliente <cliente_uuid>"
    cargar_env(os.path.join(RAIZ, ".env"))
    if len(sys.argv) == 3 and sys.argv[1] == "--cliente":
        if not re.fullmatch(r"[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}", sys.argv[2]):
            sys.exit(uso)
        fila, c = leer_construccion_cliente(sys.argv[2])
        titulo = f"Entregables de {fila['nombre_negocio']}"
        subtitulo = f"Cliente: {fila['nombre_negocio']} (estado: {fila.get('estado')})"
        destino = os.path.join(RAIZ, "entregables", f"cliente_{carpeta(fila['nombre_negocio'])}")
        reintento = "Regenera los entregables desde la ficha del cliente"
        landing_opcional = (c.get("meta") or {}).get("incluir_landing") is False
    elif len(sys.argv) == 2 and sys.argv[1].isdigit() and int(sys.argv[1]) > 0:
        proyecto_id = int(sys.argv[1])
        fila, c = leer_construccion(proyecto_id)
        titulo = f"Entregables del proyecto {proyecto_id}"
        subtitulo = f"Nicho: {fila.get('nicho_objetivo') or '(sin nicho)'}"
        destino = os.path.join(RAIZ, "entregables", f"proyecto_{proyecto_id}")
        reintento = 'Relanza el Agente 5 con "forzar": true'
        landing_opcional = False
    else:
        sys.exit(uso)

    html = c.get("landing_html")
    flujo = c.get("n8n_workflow_json")
    if isinstance(flujo, str):
        flujo = json.loads(flujo)
    if not isinstance(html, str) or not html.strip():
        if not landing_opcional:
            sys.exit("La construcción no tiene 'landing_html'.")
        html = None
    if not isinstance(flujo, dict) or "nodes" not in flujo:
        sys.exit("La construcción no tiene un 'n8n_workflow_json' válido.")

    # Mismo criterio que el Agente 5: executionOrder v1 siempre (cubre construcciones anteriores
    # a esa regla). La zona horaria no se puede deducir aquí: si falta, se avisa.
    avisos = list((c.get("control_calidad") or {}).get("avisos") or [])
    flujo["settings"] = {**(flujo.get("settings") or {}), "executionOrder": "v1"}
    if not flujo["settings"].get("timezone"):
        aviso_tz = ("El flujo no define settings.timezone: usará la zona horaria del servidor n8n del cliente. "
                    f"{reintento} o añádela al importar.")
        if not any("timezone" in a for a in avisos):
            avisos.append(aviso_tz)

    os.makedirs(destino, exist_ok=True)
    if html:
        with open(os.path.join(destino, "index.html"), "w", encoding="utf-8") as f:
            f.write(html)
    with open(os.path.join(destino, "flujo_operativo_n8n.json"), "w", encoding="utf-8") as f:
        json.dump(flujo, f, ensure_ascii=False, indent=2)

    resumen = c.get("resumen_construccion") or {}
    leeme = [f"# {titulo}", "", subtitulo, "", "## Archivos"]
    if html:
        leeme.append("- `index.html`: landing page. Antes de publicarla, reemplaza `WEBHOOK_URL_AQUI` por la URL del webhook del flujo.")
    leeme += [
        "- `flujo_operativo_n8n.json`: impórtalo en n8n (menú ⋯ → Import from file) y configura las credenciales que indican sus notas.",
        "",
        "## Instrucciones de despliegue",
        resumen.get("instrucciones_despliegue") or "(no incluidas)",
    ]
    if html and "<!-- HABLAHORA_CHAT_AQUI -->" in html:
        leeme += ["", "## Chat de HablaHora",
                  "La landing incluye `<!-- HABLAHORA_CHAT_AQUI -->` antes de `</body>`: reemplázalo por el código de incrustación del chat (consola de HablaHora → Chat web)."]
    modulos = resumen.get("modulos_implementados") or []
    if modulos:
        leeme += ["", "## Módulos implementados"] + [
            f"- **{m.get('modulo', '')}** ({m.get('disparador', '')}): {m.get('que_hace', '')}" for m in modulos
        ]
    pendiente = resumen.get("configuracion_pendiente") or []
    if pendiente:
        leeme += ["", "## Configuración pendiente antes de activar"] + [f"- {p}" for p in pendiente]
    if avisos:
        leeme += ["", "## Avisos del control de calidad (revisar antes de entregar)"] + [f"- {a}" for a in avisos]
    with open(os.path.join(destino, "LEEME.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(leeme) + "\n")

    print(f"✓ {titulo} en {os.path.relpath(destino, RAIZ)}/")
    if html:
        print(f"  - index.html ({len(html):,} caracteres)")
    print(f"  - flujo_operativo_n8n.json ({len(flujo.get('nodes', []))} nodos)")
    print("  - LEEME.md")
    if avisos:
        print(f"  ⚠ {len(avisos)} aviso(s) de control de calidad; ver LEEME.md")


if __name__ == "__main__":
    main()
