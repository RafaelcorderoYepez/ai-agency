"use client";

import { AtSign, Briefcase, CalendarClock, Settings, Columns3, Download, List, Loader2, LogOut, Plus, RefreshCw, Search, Sparkles, Trophy, UserX, Users, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ETAPAS, ORIGENES, type Etapa, type Lead, type Origen } from "@/lib/crm/tipos";
import { SelectorIdioma, useT } from "@/lib/i18n/idioma";
import type { ProyectoResumen } from "@/lib/tipos";
import { BOTON_NEON, BOTON_PRIMARIO, INPUT_NEON } from "../diagnostico/estilosConsultor";
import { cx, LogoMalla } from "../ui";
import { EtiquetaEtapa, EtiquetaPropuesta, EtiquetaSinCliente, pendienteHoy, ProximaAccion, Score, TipoTelefono } from "./comunes";
import FichaLead from "./FichaLead";
import ModalCliente from "./ModalCliente";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CLAVE_PROYECTO = "crm:proyecto";
const CLAVE_VISTA = "crm:vista";

/** Navegación entre las secciones protegidas del dashboard. */
export function NavPrincipal({ activa }: { activa?: "agentes" | "crm" | "clientes" | "configuracion" }) {
  const t = useT();
  const enlaces = [
    { id: "agentes", href: "/", etiqueta: t.crm.agentes, icono: Sparkles },
    { id: "crm", href: "/crm", etiqueta: t.crm.titulo, icono: Users },
    { id: "clientes", href: "/clientes", etiqueta: t.clientes.titulo, icono: Briefcase },
    { id: "configuracion", href: "/configuracion", etiqueta: t.config.titulo, icono: Settings },
  ] as const;
  return (
    <nav className="flex gap-1 rounded-xl border border-borde bg-black/30 p-1">
      {enlaces.map(({ id, href, etiqueta, icono: Icono }) => (
        <Link
          key={id}
          href={href}
          aria-current={activa === id ? "page" : undefined}
          className={cx(
            "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition",
            activa === id ? "bg-emerald-500 hover:bg-emerald-400 text-malla-tinta shadow-lg shadow-emerald-950/40" : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
          )}
        >
          <Icono className="size-4" /> {etiqueta}
        </Link>
      ))}
    </nav>
  );
}

export default function Crm() {
  const router = useRouter();
  const t = useT();
  const c = t.crm;
  const leadParam = useSearchParams().get("lead");
  const [proyectos, setProyectos] = useState<ProyectoResumen[]>([]);
  const [proyecto, setProyecto] = useState<number | "todos">("todos");
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [vista, setVista] = useState<"tablero" | "lista">("tablero");
  const [busqueda, setBusqueda] = useState("");
  const [origen, setOrigen] = useState<Origen | "todos">("todos");
  const [soloHoy, setSoloHoy] = useState(false);
  const [soloSinCliente, setSoloSinCliente] = useState(false);
  // Leads que ya son cliente (null = aún no cargado o falló: entonces no se muestra nada del indicador).
  const [leadsCliente, setLeadsCliente] = useState<Set<string> | null>(null);
  // Diálogo de contrato abierto al ganar un lead (o desde su ficha).
  const [dialogoCliente, setDialogoCliente] = useState<{ id: string; nombre: string } | null>(null);
  // ?lead=<id> (enlace desde la ficha de un cliente) abre directamente ese lead.
  // ?lead=<uuid> (enlace del correo de aviso) abre esa ficha; si no es un UUID válido se ignora.
  const [abiertoId, setAbiertoId] = useState<string | null>(() => {
    const id = leadParam;
    return id && UUID.test(id) ? id : null;
  });
  const [modal, setModal] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [importando, setImportando] = useState(false);
  const [buscandoContactos, setBuscandoContactos] = useState(false);

  const alLogin = useCallback(() => router.replace("/login?siguiente=%2Fcrm"), [router]);

  // Preferencias guardadas (proyecto y vista).
  useEffect(() => {
    const p = localStorage.getItem(CLAVE_PROYECTO);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (p && p !== "todos" && Number(p) > 0) setProyecto(Number(p));
    if (localStorage.getItem(CLAVE_VISTA) === "lista") setVista("lista");
  }, []);

  // Una sola carga de clientes para saber qué leads ganados siguen sin ficha de cliente.
  useEffect(() => {
    fetch("/api/clientes", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return;
        const cs: { lead_id: string | null }[] = await res.json();
        setLeadsCliente(new Set(cs.flatMap((x) => (x.lead_id ? [x.lead_id] : []))));
      })
      .catch(() => {});
  }, []);

  const cargar = useCallback(async () => {
    try {
      const [rp, rl] = await Promise.all([
        fetch("/api/proyectos", { cache: "no-store" }),
        fetch(`/api/crm/leads${proyecto === "todos" ? "" : `?proyecto=${proyecto}`}`, { cache: "no-store" }),
      ]);
      if (rl.status === 401 || rp.status === 401) return alLogin();
      const [jp, jl] = await Promise.all([rp.json(), rl.json()]);
      if (rp.ok) setProyectos(jp);
      if (!rl.ok) throw new Error(jl.error ?? `Error ${rl.status}`);
      setLeads(jl);
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
      setLeads((l) => l ?? []);
    }
  }, [proyecto, alLogin]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
  }, [cargar]);

  const sinCliente = useCallback((l: Lead) => l.etapa === "ganado" && !!leadsCliente && !leadsCliente.has(l.id), [leadsCliente]);

  const nombreProyecto = useCallback((id: number) => proyectos.find((p) => p.id === id)?.nicho_objetivo ?? `#${id}`, [proyectos]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (leads ?? [])
      .filter((l) => origen === "todos" || l.origen === origen)
      .filter((l) => !soloHoy || pendienteHoy(l))
      .filter((l) => !soloSinCliente || sinCliente(l))
      .filter((l) => !q || [l.nombre_negocio, l.telefono, l.email, l.contacto_nombre, l.direccion].some((x) => x?.toLowerCase().includes(q)))
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  }, [leads, origen, soloHoy, soloSinCliente, sinCliente, busqueda]);

  const todos = leads ?? [];
  const sinClienteN = todos.filter(sinCliente).length;
  const kpis: { titulo: string; valor: number; icono: typeof Users; alerta?: boolean; activo?: boolean; alternar?: () => void }[] = [
    { titulo: c.kpiLeads, valor: todos.length, icono: Users },
    { titulo: c.kpiContactados, valor: todos.filter((l) => l.etapa !== "nuevo").length, icono: Columns3 },
    { titulo: c.kpiHoy, valor: todos.filter(pendienteHoy).length, icono: CalendarClock, alerta: true, activo: soloHoy, alternar: () => setSoloHoy((v) => !v) },
    { titulo: c.kpiGanados, valor: todos.filter((l) => l.etapa === "ganado").length, icono: Trophy },
    // Solo si la carga de clientes salió bien.
    ...(leadsCliente ? [{ titulo: c.kpiSinCliente, valor: sinClienteN, icono: UserX, alerta: true, activo: soloSinCliente, alternar: () => setSoloSinCliente((v) => !v) }] : []),
  ];

  const actualizar = useCallback((l: Lead) => setLeads((ls) => (ls ?? []).map((x) => (x.id === l.id ? l : x))), []);

  /** Mover de etapa (arrastrar en el tablero). Optimista: si falla, se recarga. */
  const mover = async (id: string, etapa: Etapa) => {
    const lead = leads?.find((l) => l.id === id);
    if (!lead || lead.etapa === etapa) return;
    let motivo: string | null = null;
    if (etapa === "perdido") {
      const r = prompt(c.motivoPerdidaPrompt);
      if (r === null) return;
      motivo = r.trim() || null;
    }
    actualizar({ ...lead, etapa, motivo_perdida: motivo });
    try {
      const res = await fetch(`/api/crm/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(etapa === "perdido" ? { etapa, motivo_perdida: motivo } : { etapa }),
      });
      if (res.status === 401) return alLogin();
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
      actualizar(j);
      // Ganado: se abre el diálogo de contrato en el mismo gesto (si se cancela, queda el botón en su ficha).
      if (etapa === "ganado" && !leadsCliente?.has(id)) setDialogoCliente({ id, nombre: lead.nombre_negocio });
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
      cargar();
    }
  };

  const importar = async () => {
    if (proyecto === "todos") return;
    setImportando(true);
    setAviso(null);
    try {
      const res = await fetch("/api/crm/importar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ proyecto_id: proyecto }) });
      if (res.status === 401) return alLogin();
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
      setAviso({ ok: true, texto: c.importado(j.nuevos, j.existentes, j.diagnosticos ?? 0) });
      await cargar();
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setImportando(false);
    }
  };

  const buscarContactos = async () => {
    if (proyecto === "todos") return;
    setBuscandoContactos(true);
    setAviso(null);
    try {
      const res = await fetch("/api/crm/enriquecer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ proyecto_id: proyecto }) });
      if (res.status === 401) return alLogin();
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
      setAviso({ ok: true, texto: c.contactosHecho(j) });
      await cargar();
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setBuscandoContactos(false);
    }
  };

  const salir = async () => {
    await fetch("/api/diagnostico/sesion", { method: "DELETE" });
    router.replace("/login");
  };

  const abierto = leads?.find((l) => l.id === abiertoId) ?? null;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-borde bg-fondo/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <LogoMalla />
            <div>
              <h1 className="text-lg leading-tight font-bold text-white">{c.titulo}</h1>
              <p className="text-xs text-slate-400">{c.subtitulo}</p>
            </div>
          </div>
          <NavPrincipal activa="crm" />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SelectorIdioma variante="neon" />
            <select
              aria-label={c.proyecto}
              value={proyecto}
              onChange={(e) => {
                const v = e.target.value === "todos" ? "todos" : Number(e.target.value);
                localStorage.setItem(CLAVE_PROYECTO, String(v));
                setLeads(null);
                setProyecto(v);
              }}
              className={cx(INPUT_NEON, "h-10 w-auto max-w-xs bg-panel")}
            >
              <option value="todos" className="bg-panel">{c.todosProyectos}</option>
              {proyectos.map((p) => (
                <option key={p.id} value={p.id} className="bg-panel">
                  #{p.id} · {p.nicho_objetivo}
                </option>
              ))}
            </select>
            <button type="button" onClick={cargar} className="grid size-10 place-items-center rounded-xl border border-borde text-slate-200 transition hover:border-emerald-400" title={t.comun.recargar}>
              <RefreshCw className="size-4" />
            </button>
            <button type="button" onClick={salir} className="grid size-10 place-items-center rounded-xl border border-borde text-slate-200 transition hover:border-emerald-400" title={t.comun.cerrarSesion}>
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-6 py-6">
        {aviso && (
          <div className={cx("mb-5 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm break-words", aviso.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : "border-rose-500/40 bg-rose-500/10 text-rose-200")}>
            <span className="flex-1">{aviso.texto}</span>
            <button type="button" onClick={() => setAviso(null)} aria-label={t.comun.cerrar}>
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* KPIs */}
        <div className={cx("mb-5 grid gap-4 sm:grid-cols-2", kpis.length > 4 ? "lg:grid-cols-5" : "lg:grid-cols-4")}>
          {kpis.map(({ titulo, valor, icono: Icono, alerta, activo, alternar }) => (
            <button
              key={titulo}
              type="button"
              aria-pressed={alternar ? !!activo : undefined}
              onClick={alternar}
              className={cx(
                "rounded-2xl border bg-panel/80 p-4 text-left",
                alternar ? "cursor-pointer hover:border-cyan-400" : "cursor-default",
                activo ? "border-cyan-400" : "border-borde",
              )}
            >
              <div className="flex items-center justify-between text-xs text-emerald-300">
                {titulo}
                <Icono className={cx("size-4", alerta && valor ? "text-rose-400" : "text-cyan-400")} />
              </div>
              <p className="mt-1.5 text-3xl font-bold text-white tabular-nums">{leads ? valor : "–"}</p>
            </button>
          ))}
        </div>

        {/* Barra de herramientas */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-borde bg-black/30 p-1">
            {(["tablero", "lista"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={vista === v}
                onClick={() => {
                  setVista(v);
                  localStorage.setItem(CLAVE_VISTA, v);
                }}
                className={cx("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm", vista === v ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white")}
              >
                {v === "tablero" ? <Columns3 className="size-4" /> : <List className="size-4" />} {v === "tablero" ? c.tablero : c.lista}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder={c.buscar} className={cx(INPUT_NEON, "h-10 w-72 pl-9")} />
          </div>
          <select aria-label={c.colOrigen} value={origen} onChange={(e) => setOrigen(e.target.value as typeof origen)} className={cx(INPUT_NEON, "h-10 w-auto bg-panel")}>
            <option value="todos" className="bg-panel">{c.todosOrigenes}</option>
            {ORIGENES.map((o) => (
              <option key={o} value={o} className="bg-panel">
                {c.origenes[o]}
              </option>
            ))}
          </select>
          <label className={cx(BOTON_NEON, "h-10 cursor-pointer", soloHoy && "border-cyan-400 text-cyan-200")}>
            <input type="checkbox" checked={soloHoy} onChange={(e) => setSoloHoy(e.target.checked)} className="accent-cyan-500" />
            {c.soloHoy}
          </label>
          {leadsCliente && (
            <label className={cx(BOTON_NEON, "h-10 cursor-pointer", soloSinCliente && "border-cyan-400 text-cyan-200")}>
              <input type="checkbox" checked={soloSinCliente} onChange={(e) => setSoloSinCliente(e.target.checked)} className="accent-cyan-500" />
              {c.soloSinCliente}
            </label>
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" onClick={buscarContactos} disabled={proyecto === "todos" || buscandoContactos} title={proyecto === "todos" ? c.importarElige : c.buscarContactosAyuda} className={cx(BOTON_NEON, "h-10")}>
              {buscandoContactos ? <Loader2 className="size-4 animate-spin" /> : <AtSign className="size-4" />} {c.buscarContactos}
            </button>
            <button type="button" onClick={importar} disabled={proyecto === "todos" || importando} title={proyecto === "todos" ? c.importarElige : undefined} className={cx(BOTON_NEON, "h-10")}>
              {importando ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} {c.importar}
            </button>
            <button type="button" onClick={() => setModal(true)} disabled={!proyectos.length} className={cx(BOTON_PRIMARIO, "h-10")}>
              <Plus className="size-4" /> {c.nuevoLead}
            </button>
          </div>
        </div>

        {!leads ? (
          <div className="flex justify-center py-20 text-emerald-300">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : !leads.length ? (
          <div className="rounded-2xl border border-dashed border-emerald-500/40 p-12 text-center text-slate-400">
            <Users className="mx-auto mb-3 size-8 text-cyan-400" />
            {c.vacio}
          </div>
        ) : vista === "tablero" ? (
          <Tablero leads={filtrados} todos={proyecto === "todos"} nombreProyecto={nombreProyecto} sinCliente={sinCliente} onAbrir={setAbiertoId} onMover={mover} />
        ) : (
          <TablaLeads leads={filtrados} todos={proyecto === "todos"} nombreProyecto={nombreProyecto} sinCliente={sinCliente} onAbrir={setAbiertoId} />
        )}
      </main>

      {abierto && (
        <FichaLead
          key={abierto.id}
          lead={abierto}
          proyectoNombre={nombreProyecto(abierto.proyecto_id)}
          onCerrar={() => setAbiertoId(null)}
          onActualizado={actualizar}
          onEliminado={(id) => {
            setAbiertoId(null);
            setLeads((ls) => (ls ?? []).filter((l) => l.id !== id));
          }}
          onSesionCaducada={alLogin}
        />
      )}
      {dialogoCliente && (
        <ModalCliente
          leadId={dialogoCliente.id}
          nombre={dialogoCliente.nombre}
          onCerrar={() => setDialogoCliente(null)}
          onCreado={(id) => router.push(`/clientes?cliente=${id}`)}
          onSesionCaducada={alLogin}
        />
      )}
      {modal && (
        <ModalNuevoLead
          proyectos={proyectos}
          proyectoInicial={proyecto === "todos" ? proyectos[0]?.id : proyecto}
          onCerrar={() => setModal(false)}
          onCreado={(l) => {
            setModal(false);
            setLeads((ls) => [l, ...(ls ?? [])]);
            setAbiertoId(l.id);
          }}
          onSesionCaducada={alLogin}
        />
      )}
    </div>
  );
}

// ── Tablero Kanban ───────────────────────────────────────────────────────────
function Tarjeta({ lead, proyecto, sinCliente, onAbrir }: { lead: Lead; proyecto?: string; sinCliente: boolean; onAbrir: () => void }) {
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", lead.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={onAbrir}
      className="w-full cursor-grab rounded-xl border border-borde bg-panel p-3 text-left transition hover:border-emerald-400 active:cursor-grabbing"
    >
      <div className="flex items-start gap-2.5">
        <Score valor={lead.score} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{lead.nombre_negocio}</p>
          {lead.direccion && <p className="truncate text-xs text-slate-500">{lead.direccion}</p>}
          {proyecto && <p className="truncate text-[11px] text-slate-400">{proyecto}</p>}
        </div>
        <TipoTelefono lead={lead} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <EtiquetaPropuesta lead={lead} />
        {sinCliente && <EtiquetaSinCliente />}
        <ProximaAccion lead={lead} compacta />
      </div>
    </button>
  );
}

function Tablero({ leads, todos, nombreProyecto, sinCliente, onAbrir, onMover }: {
  leads: Lead[];
  todos: boolean;
  nombreProyecto: (id: number) => string;
  sinCliente: (l: Lead) => boolean;
  onAbrir: (id: string) => void;
  onMover: (id: string, etapa: Etapa) => void;
}) {
  const c = useT().crm;
  const [sobre, setSobre] = useState<Etapa | null>(null);
  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {ETAPAS.map((etapa) => {
        const columna = leads.filter((l) => l.etapa === etapa);
        return (
          <section
            key={etapa}
            aria-label={c.etapas[etapa]}
            onDragOver={(e) => {
              e.preventDefault();
              setSobre(etapa);
            }}
            onDragLeave={() => setSobre((s) => (s === etapa ? null : s))}
            onDrop={(e) => {
              e.preventDefault();
              setSobre(null);
              const id = e.dataTransfer.getData("text/plain");
              if (id) onMover(id, etapa);
            }}
            className={cx(
              "flex w-72 shrink-0 flex-col rounded-2xl border bg-black/20 transition",
              sobre === etapa ? "border-cyan-400 bg-cyan-500/5" : "border-borde",
            )}
          >
            <header className="flex items-center justify-between gap-2 border-b border-borde px-3 py-2.5">
              <EtiquetaEtapa etapa={etapa} />
              <span className="text-xs font-semibold text-slate-400 tabular-nums">{columna.length}</span>
            </header>
            <div className="flex max-h-[calc(100vh-22rem)] min-h-32 flex-col gap-2 overflow-y-auto p-2">
              {columna.map((l) => (
                <Tarjeta key={l.id} lead={l} proyecto={todos ? nombreProyecto(l.proyecto_id) : undefined} sinCliente={sinCliente(l)} onAbrir={() => onAbrir(l.id)} />
              ))}
              {!columna.length && <p className="py-6 text-center text-xs text-slate-600">{sobre === etapa ? c.soltarAqui : "—"}</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ── Lista ────────────────────────────────────────────────────────────────────
function TablaLeads({ leads, todos, nombreProyecto, sinCliente, onAbrir }: { leads: Lead[]; todos: boolean; nombreProyecto: (id: number) => string; sinCliente: (l: Lead) => boolean; onAbrir: (id: string) => void }) {
  const c = useT().crm;
  if (!leads.length) return <p className="py-12 text-center text-sm text-slate-500">{c.sinResultados}</p>;
  return (
    <section className="overflow-hidden rounded-2xl border border-borde bg-panel/80">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-borde text-xs text-emerald-300 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">{c.colScore}</th>
              <th className="px-4 py-3 font-medium">{c.colNegocio}</th>
              <th className="px-4 py-3 font-medium">{c.colEtapa}</th>
              <th className="px-4 py-3 font-medium">{c.colContacto}</th>
              <th className="px-4 py-3 font-medium">{c.colOrigen}</th>
              <th className="px-4 py-3 font-medium">{c.colProxima}</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id} onClick={() => onAbrir(l.id)} className="cursor-pointer border-b border-borde/50 align-top transition hover:bg-white/[0.03]">
                <td className="px-4 py-3">
                  <Score valor={l.score} />
                </td>
                <td className="max-w-72 px-4 py-3">
                  <button type="button" className="text-left font-medium text-white hover:underline">{l.nombre_negocio}</button>
                  <p className="truncate text-xs text-slate-500">{todos ? nombreProyecto(l.proyecto_id) : l.direccion}</p>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col items-start gap-1">
                    <EtiquetaEtapa etapa={l.etapa} />
                    <EtiquetaPropuesta lead={l} />
                    {sinCliente(l) && <EtiquetaSinCliente />}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <TipoTelefono lead={l} /> {l.telefono}
                  </span>
                  {l.email && <span className="text-slate-500">{l.email}</span>}
                </td>
                <td className="px-4 py-3 text-xs text-slate-400">{c.origenes[l.origen]}</td>
                <td className="max-w-64 px-4 py-3">
                  <ProximaAccion lead={l} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ── Alta manual ──────────────────────────────────────────────────────────────
function ModalNuevoLead({ proyectos, proyectoInicial, onCerrar, onCreado, onSesionCaducada }: {
  proyectos: ProyectoResumen[];
  proyectoInicial?: number;
  onCerrar: () => void;
  onCreado: (l: Lead) => void;
  onSesionCaducada: () => void;
}) {
  const t = useT();
  const c = t.crm;
  const [f, setF] = useState({ proyecto_id: proyectoInicial ?? 0, nombre_negocio: "", contacto_nombre: "", telefono: "", email: "", sitio_web: "" });
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const campo = (k: keyof typeof f, etiqueta: string, tipo = "text") => (
    <label className="block">
      <span className="mb-1 block text-xs text-slate-400">{etiqueta}</span>
      <input type={tipo} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={INPUT_NEON} />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => !enviando && onCerrar()}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          setEnviando(true);
          setError(null);
          try {
            const res = await fetch("/api/crm/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
            if (res.status === 401) return onSesionCaducada();
            const j = await res.json();
            if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
            onCreado(j);
          } catch (err) {
            setError((err as Error).message);
            setEnviando(false);
          }
        }}
        className="w-full max-w-lg space-y-3 rounded-2xl border border-emerald-500/40 bg-panel p-6 shadow-2xl shadow-cyan-950/60"
      >
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <Plus className="size-5 text-cyan-400" /> {c.modalTitulo}
        </h2>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">{c.proyecto}</span>
          <select value={f.proyecto_id} onChange={(e) => setF({ ...f, proyecto_id: Number(e.target.value) })} className={cx(INPUT_NEON, "bg-panel")}>
            {proyectos.map((p) => (
              <option key={p.id} value={p.id} className="bg-panel">
                #{p.id} · {p.nicho_objetivo}
              </option>
            ))}
          </select>
        </label>
        {campo("nombre_negocio", c.nombreNegocio)}
        <div className="grid gap-3 sm:grid-cols-2">
          {campo("contacto_nombre", c.contactoNombre)}
          {campo("telefono", c.telefono, "tel")}
          {campo("email", c.email, "email")}
          {campo("sitio_web", c.web)}
        </div>
        {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onCerrar} className="rounded-xl px-4 py-2 text-sm text-slate-400 hover:text-white">
            {t.comun.cancelar}
          </button>
          <button type="submit" disabled={enviando || f.nombre_negocio.trim().length < 2 || !f.proyecto_id} className={BOTON_PRIMARIO}>
            {enviando && <Loader2 className="size-4 animate-spin" />} {c.crear}
          </button>
        </div>
      </form>
    </div>
  );
}
