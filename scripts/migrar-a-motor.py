#!/usr/bin/env python3
"""Reemplaza en los flujos de n8n cada par "AI Agent" + "Anthropic Chat Model" por un nodo HTTP Request
que llama al motor de agentes (motor-claude/, Claude Agent SDK): POST __MOTOR_CLAUDE_URL__/ejecutar.

- El nodo nuevo conserva el MISMO nombre y posición, y el motor devuelve { output }, igual que el
  AI Agent: las conexiones y los nodos que leen $('AI Agent - …').first().json.output no cambian.
- El prompt de sistema ya no va embebido: el motor lee prompts/<id>.md en cada llamada.
- Se eliminan los nodos lmChatAnthropic y las herramientas (Tavily pasa a ser una herramienta MCP del motor).
- Idempotente: un flujo ya migrado no cambia. n8n-setup.sh sustituye __MOTOR_CLAUDE_URL__ al importar.

Uso: python3 scripts/migrar-a-motor.py
"""
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AGENTE = "@n8n/n8n-nodes-langchain.agent"
MODELO = "@n8n/n8n-nodes-langchain.lmChatAnthropic"
CRED_MOTOR = {"httpHeaderAuth": {"id": "credMotorClaude1", "name": "Motor Claude"}}


def prompt_de(flujo):
    """flujo_agente_5_3.json → '05_3_constructor_cliente' (misma convención que sync-prompts.py)."""
    m = re.search(r"flujo_agente_(\d+)(?:_(\d+))?\.json$", flujo)
    n, sub = int(m.group(1)), m.group(2)
    prefijo = f"{n:02d}_{sub}_" if sub else f"{n:02d}_"
    candidatos = []
    for ruta in glob.glob(os.path.join(ROOT, "prompts", f"{prefijo}*.md")):
        base = os.path.basename(ruta)[:-3]
        # 05_*.md no debe tomar 05_2_*.md: tras el prefijo del agente principal no puede venir un número
        if not sub and re.match(r"\d", base[len(prefijo):]):
            continue
        candidatos.append(base)
    if len(candidatos) != 1:
        raise SystemExit(f"{os.path.basename(flujo)}: se esperaba 1 prompt con prefijo {prefijo}, hay {candidatos}")
    return candidatos[0]


def expresion(texto):
    """'=PARTE: x {{ expr }}' (modo expresión de n8n) → expresión JS que produce el mismo string."""
    if not texto.startswith("="):
        return json.dumps(texto)
    partes, resto = [], texto[1:]
    for literal, expr in re.findall(r"(.*?)(?:\{\{(.*?)\}\}|$)", resto, flags=re.S):
        if literal:
            partes.append(json.dumps(literal))
        if expr and expr.strip():
            partes.append(f"String(({expr.strip()}) ?? \"\")")
    return " + ".join(partes) if partes else '""'


def migrar(ruta):
    w = json.load(open(ruta, encoding="utf-8"))
    nodos = {n["name"]: n for n in w["nodes"]}
    agentes = [n for n in w["nodes"] if n["type"] == AGENTE]
    if not agentes:
        return False
    con = w["connections"]
    prompt = prompt_de(ruta)
    quitar = set()
    for ag in agentes:
        # Modelo y herramientas conectados a este agente
        modelo = herramientas = None
        tavily = False
        for origen, salidas in con.items():
            for tipo, ramas in salidas.items():
                if any(d["node"] == ag["name"] for rama in ramas for d in rama):
                    if tipo == "ai_languageModel":
                        modelo = nodos[origen]
                        quitar.add(origen)
                    elif tipo == "ai_tool":
                        tavily = tavily or "tavily" in json.dumps(nodos[origen]["parameters"]).lower()
                        quitar.add(origen)
        max_tokens = (modelo or {}).get("parameters", {}).get("options", {}).get("maxTokensToSample", 8000)
        max_turnos = ag["parameters"].get("options", {}).get("maxIterations")
        cuerpo = [f'prompt: {json.dumps(prompt)}', f"mensaje: {expresion(ag['parameters'].get('text', ''))}", f"max_tokens: {max_tokens}"]
        if tavily:
            cuerpo.append('herramientas: ["tavily"]')
        if max_turnos:
            cuerpo.append(f"max_turnos: {max_turnos}")
        nuevo = {
            "parameters": {
                "method": "POST",
                "url": "__MOTOR_CLAUDE_URL__/ejecutar",
                "authentication": "genericCredentialType",
                "genericAuthType": "httpHeaderAuth",
                "sendBody": True,
                "specifyBody": "json",
                "jsonBody": "={{ JSON.stringify({ " + ", ".join(cuerpo) + " }) }}",
                "options": {"timeout": 600000},
            },
            "id": ag["id"],
            "name": ag["name"],
            "type": "n8n-nodes-base.httpRequest",
            "typeVersion": 4.2,
            "position": ag["position"],
            "credentials": CRED_MOTOR,
        }
        for k in ("onError", "continueOnFail", "alwaysOutputData", "retryOnFail", "notes"):
            if k in ag:
                nuevo[k] = ag[k]
        w["nodes"][w["nodes"].index(ag)] = nuevo
    w["nodes"] = [n for n in w["nodes"] if n["name"] not in quitar]
    for origen in list(con):
        if origen in quitar:
            del con[origen]
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(w, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"→ {os.path.basename(ruta)}: {len(agentes)} agente(s) → motor (prompt {prompt}); quitados: {sorted(quitar)}")
    return True


cambios = sum(migrar(r) for r in sorted(glob.glob(os.path.join(ROOT, "flujo_agente_*.json"))))
print(f"Flujos migrados: {cambios}" if cambios else "Nada que migrar (ya usan el motor).")
