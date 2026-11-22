# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

Early-stage project with no test suite yet. Git repo on `main`, pushed to the private GitHub repo `RafaelcorderoYepez/ai-agency` (`gh` authenticated over HTTPS); `entregables/` is gitignored because `exportar_construccion.py` regenerates it and it may hold client data. The repo holds agent system prompts in `prompts/`, the n8n workflows, helper scripts, the `dashboard/` app, plus a root `.env` (template: `.env.example`) holding `TAVILY_API_KEY` (Tavily web search, so the agents can do real-time research) and the Supabase credentials for the `Proyectos` table. Don't read, print, or commit secret values. `flujo_agente_N.json` are importable n8n workflows, one per agent (agent 1: Webhook `{ "proyecto_id" }` → Supabase read of `nicho_objetivo` → AI Agent with Claude + Tavily → Supabase update of `Proyectos`); each workflow's system message is a copy of its `prompts/NN_*.md`: edit the `.md`, then run `python3 scripts/sync-prompts.py` (the setup script runs it automatically). Workflows share one pattern: validate input → read row → validate row/`estado` → AI Agent → parse JSON → update row → respond.

## Commands

n8n runs locally in Docker (`docker-compose.yml`, n8n 2.x, UI at http://localhost:5678, data in the `n8n_data` volume, `.env` loaded via `env_file`).

```bash
docker compose up -d --force-recreate   # start; --force-recreate is required after editing .env
./scripts/n8n-setup.sh                  # (re)create credentials from .env + import workflows (idempotent)
curl -X POST http://localhost:5678/webhook/agente-investigador \
  -H 'Content-Type: application/json' -d '{"proyecto_id": 1}'   # agent 1; add "forzar": true to re-run
curl -X POST http://localhost:5678/webhook/agente-marketing \
  -H 'Content-Type: application/json' -d '{"proyecto_id": 1}'   # agent 2 (needs estado research_listo)
curl -X POST http://localhost:5678/webhook/agente-comercial \
  -H 'Content-Type: application/json' -d '{"proyecto_id": 1}'   # agent 4 (needs copy_listo or leads_listos)
curl -X POST http://localhost:5678/webhook/agente-constructor \
  -H 'Content-Type: application/json' -d '{"proyecto_id": 1}'   # agent 5 (needs propuesta_lista; ~3 min)
curl -X POST http://localhost:5678/webhook/agente-diagnostico \
  -H 'Content-Type: application/json' -d '{"proyecto_id": 1}'   # agent 5.2 (needs propuesta_lista or construido; ~35 s)
python3 exportar_construccion.py 1                               # write agent 5 deliverables to entregables/proyecto_1/
```

The webhook responds 400/404/409/422/502 with `{ok:false,error}` on validation failures and 200 with the agent's output column (`output_research`, `output_copy`, …) on success. Credential IDs are fixed (`credAnthropic001`, `credTavily000001`, `credSupabase0001`) and referenced by the workflow JSON; `n8n-setup.sh` builds them inside the container from env vars so secrets never touch repo files. After editing a workflow JSON, re-run the setup script: importing deactivates a workflow, so the script re-publishes each one (`n8n publish:workflow --id=<id>`, n8n 2.x wording for activate). To add a workflow, append it to `FLUJOS` in the script; each `flujo_agente_N.json` has a fixed top-level `id`. Never change `N8N_ENCRYPTION_KEY` once credentials exist.

## Dashboard (`dashboard/`)

Next.js 16 (App Router, Turbopack, `cacheComponents: true`), TypeScript, Tailwind v4, lucide-react. Read `dashboard/AGENTS.md`: this Next version has breaking changes vs. older training data; check `dashboard/node_modules/next/dist/docs/` before using an API.

```bash
cd dashboard && npm run dev      # http://localhost:3100 (bound to 127.0.0.1; port 3000 is taken by another app on this machine)
npx next typegen && npx tsc --noEmit && npm run lint   # RouteContext types are generated, so typegen first
```

- **Auth:** `src/proxy.ts` (Next 16's renamed middleware) protects `/`, `/diagnostico/:id/admin`, `/api/proyectos/*` and `/api/agentes/*` with the consultant session (`ADMIN_PASSWORD`, httpOnly HMAC cookie, login at `/login`); each of those API routes re-checks `esAdmin()`. Public: the survey `/diagnostico/:id`, its `GET .../config` and `POST .../envios`.
- **CRM (`/crm`, `src/components/crm/`, `src/lib/crm/`, `src/lib/servidor/crm.ts`, API `src/app/api/crm/*`):** tables `leads` + `actividades` (migration `supabase/migraciones/2026-11-22_crm_leads_actividades.sql`). Leads are unique per project by `clave_dedupe` (`tel:<digits>` > `web:<domain>` > `nombre:<normalized>`), so `importarLeads()` (copies `output_leads.leads_calificados`, `ON CONFLICT DO NOTHING`) is idempotent; the dashboard calls it automatically after agent 3 succeeds. A contact activity (WhatsApp, call, email, meeting) on a `nuevo` lead moves it to `contactado`; every stage change is logged as `cambio_etapa`. `whatsapp_probable` comes from `esMovil()` (CL/PE/CO/AR/ES numbering). WhatsApp is never sent automatically (manual `wa.me` links only). `ETAPAS`/`ORIGENES`/`TIPOS_ACTIVIDAD` must match the table CHECKs.
- **i18n (es/en):** UI strings live in `src/lib/i18n/es.ts` / `en.ts` (`en` is typed as `Textos`, so a missing key fails `tsc`); `useT()` + `SelectorIdioma`, language in localStorage. Agent outputs are shown as generated (not translated). Survey answers always store the Spanish option names; `localizar.ts` maps them to English by position for display and documents; `respuestas_survey.idioma` records the client's language and is the default document language.
- **No secrets in the browser.** Contrary to the original spec (`NEXT_PUBLIC_SUPABASE_ANON_KEY`), all Supabase and n8n access goes through Route Handlers in `src/app/api/*` using server-only env vars from `dashboard/.env.local` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, optional `N8N_WEBHOOK_AGENTE_1..5`, defaulting to the local webhooks). `src/lib/servidor/*` imports `server-only`. This avoids opening `Proyectos` to the anon role via RLS and avoids CORS to n8n.
- `POST /api/agentes/:n` proxies to the agent's webhook with `node:http` (not `fetch`: undici's 300 s header timeout would kill agent 5); sends `forzar: true` on re-runs and `fuente: "places"` for agent 3.
- The landing preview is served by `GET /api/proyectos/:id/landing` with a `Content-Security-Policy: sandbox` header and shown via `<iframe src>`. Do not switch back to `srcdoc`: Tailwind's CDN renders a blank page inside srcdoc iframes.
- `src/lib/agentes.ts` is the single source for the 5 agents plus sub-agent `SUBAGENTE_DIAGNOSTICO` (5.2, shown inside agent 5's card with an "Abrir App de Diagnóstico" link; `POST /api/agentes/5.2`, env `N8N_WEBHOOK_AGENTE_5_2`) (command, column, prerequisites); `src/lib/tipos.ts` types every `output_*`, all-optional because older projects have older schemas.
- **Diagnostic & presales app** (route groups `src/app/diagnostico/(publico)/[proyectoId]` = survey with its own corporate light/dark theme and accessibility menu, `(consultor)/[proyectoId]/admin` = panel in the dashboard's neon style; components in `src/components/diagnostico/`, logic in `src/lib/diagnostico/`): public multi-step survey driven entirely by `config_diagnostico` (normalized by `normalizarConfig`, generic USD fallback when null), plus `/diagnostico/[id]/admin` for the consultant. Writes to `public.diagnosticos_clientes` (needs `GRANT SELECT, INSERT, UPDATE ... TO service_role`). Public endpoints (`GET .../config`, `POST .../envios`) expose only nicho + config, re-validate options against the config and recompute the price server-side; the price breakdown lives in `respuestas_survey.precio_detalle` and `precio_calculado` is its total. Admin auth uses server-only `ADMIN_PASSWORD` (not `NEXT_PUBLIC_`) and an httpOnly HMAC cookie checked by `esAdmin()` in every admin route. The 5 Markdown docs are deterministic templates (`documentos.ts` es, `documentos_en.ts` en, entry point `generar.ts`) regenerated live and saved on "Guardar cambios"; `notas_consultor` go into internal docs (PRD, Dev_Notes) only, never into the proposal. Markdown is rendered to React elements (`Markdown.tsx`), never raw HTML, because it contains visitor input. Dark mode uses the `oscuro:` variant (screen-only, so PDFs print light); PDF = `window.print()` with `print:` utilities. The accessibility menu (`Accesibilidad.tsx`) scales the root font-size and applies `a11y-*` classes / CSS filters to the survey container; the menu itself must stay outside that container (a `filter` breaks `position: fixed`).

## Concept

An "AI agency": a pipeline of specialized LLM agents for a B2B digital agency. Each agent has its own system prompt file, named `NN_<role>.md` in Spanish (e.g. `01_investigador.md`), and the number gives its order in the pipeline. All prompt content is in Spanish, so write new prompts and JSON field names in Spanish to match.

### Agent pipeline (as defined so far)

1. **Investigador** (`prompts/01_investigador.md`): market researcher. Input is a `nicho_objetivo`. It must use web search to find 3+ real competitors, the 3 most urgent financial or operational pains, and an Ideal Customer Profile (ICP).
2. **Marketing** (`prompts/02_marketing.md`, `flujo_agente_2.json`): turns `output_research` into sales copy (landing, 3-email cold sequence, WhatsApp/LinkedIn messages, Meta/Google ads) in `output_copy`. No tools. Niche-agnostic: it receives `nicho_objetivo` plus `output_research` and derives audience, locale/currency and offer from the research, so new prompts should likewise stay generic and read niche specifics from the data.
3. **Prospectador** (`prompts/03_prospectador.md`, `flujo_agente_3.json`, webhook `agente-prospectador`, body `{proyecto_id, fuente?: "places"|"apify"}`): builds up to 3 short Google Maps queries from `cliente_ideal` (new format `busqueda.google_maps` × `busqueda.zonas`; old projects have `palabras_clave_busqueda`, filtered to ≤50 chars without LinkedIn/señales), calls Google Places API (New) `places:searchText` once per query (20 results each), normalizes/dedupes, drops leads with neither phone nor website and caps at 45 (`MAX_LEADS_AGENTE`; more and the agent's JSON gets truncated by the 20k-token output limit) into `leads_crudos`, and the agent scores them into `output_leads.leads_calificados` (plus `parametros_busqueda` for traceability). `fuente: "apify"` ends in a NoOp placeholder + 501 until phase 2. Needs `GOOGLE_PLACES_API_KEY` (optional in setup; without it the workflow can't be published). Never moves `estado` backwards: projects already in `propuesta_lista`/`construido` only get `output_leads`.

4. **Comercial** (`prompts/04_comercial.md`, `flujo_agente_4.json`, webhook `agente-comercial`): builds the niche's base commercial proposal from `nicho_objetivo` + `output_research` + `output_copy` into `output_propuesta`, setting `estado = propuesta_lista`. Every field is client-facing ("usted", ready to send) except `notas_internas`, which holds assumptions, estimated figures and things the salesperson must confirm; strip it before sending a proposal to a client.

5. **Constructor** (`prompts/05_constructor.md`, `flujo_agente_5.json`, webhook `agente-constructor`, needs `propuesta_lista`): builds a Tailwind landing page and an importable n8n workflow for the client from research + copy + proposal (`notas_internas` is stripped first so sales notes never reach client assets). It runs **two AI Agent calls** sharing the same system prompt — the user message starts with `PARTE: landing` (raw HTML, no JSON) or `PARTE: flujo` (JSON `{instrucciones_despliegue, n8n_workflow_json}`) — because Sonnet 5.5's adaptive thinking counts against the 20k output limit and both assets don't fit in one call. A Code node joins them into `output_construccion` with a non-blocking `control_calidad.avisos`. The landing form posts `{nombre, empresa, whatsapp, origen}`, which is the contract with the generated workflow's Webhook. `python3 exportar_construccion.py <id>` (stdlib only, reads `.env`) writes `entregables/proyecto_<id>/{index.html, flujo_operativo_n8n.json, LEEME.md}`.

5.2. **Config diagnóstico** (`prompts/05_2_config_diagnostico.md`, `flujo_agente_5_2.json`, webhook `agente-diagnostico`, needs `output_research` + `output_propuesta`, estado `propuesta_lista` or `construido`): generates `config_diagnostico`, the JSON that parametrizes the multi-step diagnostic web app for the niche/country (branding + data-protection law, currency, local payment gateways, add-ons and processes with `precio_base`, `precios_base`). The main object is Spanish (canonical, holds the prices) plus `traduccion_en`: same structure, texts only, lists in the same order/length, matched by position in `normalizarConfig`; configs without it still work (English falls back to Spanish). Client-facing, so `notas_internas` is stripped from the proposal first. It does **not** change `estado` (no enum value for it) and returns 409 if `config_diagnostico` already exists unless `forzar: true`. Sub-agent naming: `flujo_agente_5_2.json` ↔ `prompts/05_2_*.md` (`sync-prompts.py` keeps it separate from agent 5's `05_*.md`).

**Development order differs from production:** production runs 1 → 2 → 3 → 4 → 5, but agent 4 is being built *before* agent 3. Until agent 3 exists, `output_leads` is NULL everywhere, so agent 4 must not read or require it, and it accepts projects in `copy_listo` (dev path) as well as `leads_listos` (future production path).

### Supabase state

Table `public."Proyectos"` (capitalized, so PostgREST/n8n must use `Proyectos`). Full DDL lives in `supabase/esquema.sql` (fresh DB); changes to an existing DB go in `supabase/migraciones/` and must also be reflected in `esquema.sql`. `diagnosticos_clientes.estado` has a CHECK constraint that must match `ESTADOS_DIAGNOSTICO` in `dashboard/src/lib/diagnostico/tipos.ts`. Each agent writes its result to a `jsonb` column and advances `estado`, a single `estados_proyecto` enum (not an array):

`pendiente` → `research_listo` (`output_research`) → `copy_listo` (`output_copy`) → `leads_listos` (`output_leads`) → `propuesta_lista` (`output_propuesta`) → `construido` (`output_construccion`).

### Prompt conventions

Every prompt uses the sections `# ROL`, `# HERRAMIENTAS DISPONIBLES`, `# INSTRUCCIONES`, and `# FORMATO DE SALIDA (STRICT JSON)`.

Agents must output **only** a raw JSON object (sole exception: agent 5's `PARTE: landing` call returns raw HTML), with no prose and no markdown code fences, so the next agent or the orchestrator can parse it directly. The JSON schema in each prompt is the contract between agents. When you change a schema field, update every downstream prompt or code that reads it.
