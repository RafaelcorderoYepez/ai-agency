#!/usr/bin/env python3
"""[Obsoleto para los agentes migrados al motor] Copia cada prompts/NN_*.md al system message de los
AI Agent de flujo_agente_<N>.json.

Desde la migración al motor de agentes (motor-claude/, Claude Agent SDK; scripts/migrar-a-motor.py) los
flujos ya no tienen nodos AI Agent: el motor lee prompts/<id>.md en cada llamada, así que editar el .md
basta. Este script solo actúa sobre flujos que aún tengan nodos AI Agent y no falla con los demás.

Los sub-agentes usan un sufijo: flujo_agente_5_2.json ↔ prompts/05_2_*.md
(y prompts/05_*.md sigue siendo solo el del agente 5).

Los prompts son la fuente de verdad; los flujos de n8n llevan una copia embebida.
Uso: python3 scripts/sync-prompts.py   (n8n-setup.sh lo ejecuta antes de importar)
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AGENT_TYPE = "@n8n/n8n-nodes-langchain.agent"

cambios = 0

def clave_prompt(ruta):
    """prompts/05_constructor.md → (5, None); prompts/05_2_config_diagnostico.md → (5, 2)."""
    m = re.match(r"(\d+)(?:_(\d+))?_[^\d]", os.path.basename(ruta))
    return (int(m.group(1)), int(m.group(2)) if m.group(2) else None) if m else None


todos_prompts = glob.glob(os.path.join(ROOT, "prompts", "*.md"))

for flujo in sorted(glob.glob(os.path.join(ROOT, "flujo_agente_*.json"))):
    m = re.search(r"flujo_agente_(\d+)(?:_(\d+))?\.json$", flujo)
    if not m:
        print(f"⚠ {os.path.basename(flujo)}: nombre no reconocido; se ignora.")
        continue
    clave = (int(m.group(1)), int(m.group(2)) if m.group(2) else None)
    patron = f"{clave[0]:02d}_" + (f"{clave[1]}_" if clave[1] is not None else "") + "*.md"
    prompts = [p for p in todos_prompts if clave_prompt(p) == clave]
    if not prompts:
        print(f"⚠ {os.path.basename(flujo)}: falta prompts/{patron}; se deja su system message sin cambios.")
        continue
    if len(prompts) > 1:
        sys.exit(f"Se esperaba un único prompts/{patron} para {os.path.basename(flujo)}; hay {len(prompts)}.")
    texto = open(prompts[0], encoding="utf-8").read()

    with open(flujo, encoding="utf-8") as f:
        wf = json.load(f)
    # Todos los AI Agent del flujo comparten el prompt (el Agente 5 usa dos: landing y flujo).
    agentes = [x for x in wf["nodes"] if x["type"] == AGENT_TYPE]
    if not agentes:
        continue  # flujo migrado al motor: el prompt se lee en vivo de prompts/

    cambiado = False
    for agente in agentes:
        opciones = agente["parameters"].setdefault("options", {})
        if opciones.get("systemMessage") != texto:
            opciones["systemMessage"] = texto
            cambiado = True
    if cambiado:
        with open(flujo, "w", encoding="utf-8") as f:
            json.dump(wf, f, ensure_ascii=False, indent=2)
        cambios += 1
        print(f"→ {os.path.basename(flujo)} actualizado desde {os.path.relpath(prompts[0], ROOT)}")

print(f"Prompts sincronizados ({cambios} flujo(s) cambiado(s)).")
