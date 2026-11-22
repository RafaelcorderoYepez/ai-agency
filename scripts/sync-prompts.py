#!/usr/bin/env python3
"""Copia cada prompts/NN_*.md al system message de los AI Agent de flujo_agente_<N>.json.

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
for flujo in sorted(glob.glob(os.path.join(ROOT, "flujo_agente_*.json"))):
    n = int(re.search(r"flujo_agente_(\d+)\.json$", flujo).group(1))
    prompts = glob.glob(os.path.join(ROOT, "prompts", f"{n:02d}_*.md"))
    if not prompts:
        print(f"⚠ {os.path.basename(flujo)}: falta prompts/{n:02d}_*.md; se deja su system message sin cambios.")
        continue
    if len(prompts) > 1:
        sys.exit(f"Se esperaba un único prompts/{n:02d}_*.md para {os.path.basename(flujo)}; hay {len(prompts)}.")
    texto = open(prompts[0], encoding="utf-8").read()

    with open(flujo, encoding="utf-8") as f:
        wf = json.load(f)
    # Todos los AI Agent del flujo comparten el prompt (el Agente 5 usa dos: landing y flujo).
    agentes = [x for x in wf["nodes"] if x["type"] == AGENT_TYPE]
    if not agentes:
        sys.exit(f"{os.path.basename(flujo)} no tiene ningún nodo AI Agent.")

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
