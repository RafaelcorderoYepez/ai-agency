"use client";

import { ArrowLeft, ArrowRight, Check, CheckCircle2, Loader2, LockKeyhole, Send } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CANALES, canalesOfrecidos, hablahoraDisponibleEn, PLAN_IDS, PLANES, precioEn, type Modalidad, type PlanId } from "@/lib/hablahora/planes";
import { traductor } from "@/lib/diagnostico/localizar";
import { formatoMoneda } from "@/lib/diagnostico/precios";
import { errorContacto, errorNegocio, errorServicios } from "@/lib/diagnostico/validacion";
import { TONOS_MARCA, type DatosCliente, type RespuestaConfig, type RespuestasSurvey } from "@/lib/diagnostico/tipos";
import { SelectorIdioma, useIdioma, useT } from "@/lib/i18n/idioma";
import { MenuAccesibilidad, useAccesibilidad } from "./Accesibilidad";
import Cargando from "./Cargando";
import { EnlaceInvalido, useProyectoId, type ParamsDiagnostico } from "./ParamsProyecto";
import { BotonTema } from "./Tema";
import { CLASE_INPUT, cx, Interruptor, Multiple, Opcion, Seccion, Texto } from "./campos";

type IdPaso = "contacto" | "negocio" | "presencia" | "especialidades" | "funcionalidades" | "automatizacion" | "asistente";

const RESPUESTAS_INICIALES: RespuestasSurvey = {
  negocio: { nombre_negocio: "", razon_social: "", direccion: "", horario: "", publico_objetivo: [] },
  solicita_web: true,
  presencia: { tiene_dominio: false, dominio: "", correo_corporativo: "", tono_marca: "", paleta_colores: "" },
  especialidades: [],
  funcionalidades: { addons_web: [], pasarelas_pago: [], modulos_ia: [] },
  solicita_automatizacion: false,
  procesos_operativos: [],
};

const MODALIDADES_ENCUESTA: Modalidad[] = ["hablahora", "automatizacion", "recomiendame", "ninguno"];

/** Paso "Asistente de reservas": los montos salen del catálogo (precioEn); el servidor los recalcula al guardar. */
function PasoAsistente({ r, moneda, onCambio }: { r: RespuestasSurvey; moneda: string; onCambio: (v: NonNullable<RespuestasSurvey["asistente"]>) => void }) {
  const s = useT().survey;
  const a = s.asistente;
  const actual = r.asistente;
  const disponible = hablahoraDisponibleEn(moneda);
  const modalidades = MODALIDADES_ENCUESTA.filter((m) => m !== "hablahora" || disponible);
  const elegirModalidad = (m: Modalidad) => {
    if (m === "hablahora") onCambio({ modalidad: m, plan: actual?.plan ?? "profesional" });
    else onCambio({ modalidad: m });
  };
  const fmt = (n: number) => formatoMoneda(n, moneda);

  return (
    <>
      <Seccion titulo={a.pregunta}>
        <div className="grid gap-2">
          {modalidades.map((m) => (
            <Opcion key={m} tipo="radio" nombre="asistente-modalidad" marcada={actual?.modalidad === m} onCambio={() => elegirModalidad(m)}>
              <span className="block font-semibold">{a.opciones[m]}</span>
              <span className="block text-xs text-eje-tenue oscuro:text-eje-apagado">{a.opciones[`${m}Desc` as const]}</span>
            </Opcion>
          ))}
        </div>
      </Seccion>

      {actual?.modalidad === "recomiendame" && (
        <Seccion titulo={a.tieneAgenda}>
          <div className="grid grid-cols-2 gap-2">
            {[true, false].map((v) => (
              <Opcion key={String(v)} tipo="radio" nombre="asistente-agenda" marcada={actual.tiene_agenda === v} onCambio={() => onCambio({ modalidad: "recomiendame", tiene_agenda: v })}>
                {v ? s.si : s.no}
              </Opcion>
            ))}
          </div>
        </Seccion>
      )}

      {actual?.modalidad === "hablahora" && (
        <Seccion titulo={a.planTitulo}>
          <div className="grid gap-3 sm:grid-cols-3">
            {PLAN_IDS.map((id: PlanId) => {
              const plan = PLANES[id];
              const precio = precioEn(id, moneda);
              if (!precio) return null;
              const marcada = actual.plan === id;
              return (
                <label
                  key={id}
                  className={cx(
                    "flex cursor-pointer flex-col gap-2 rounded-lg border p-4 text-sm transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-eje-cobalto/25 oscuro:has-[:focus-visible]:ring-eje-celeste/50",
                    marcada
                      ? "border-eje-cobalto bg-eje-azulado text-eje-marino oscuro:border-eje-celeste oscuro:bg-eje-panel-3 oscuro:text-eje-nieve"
                      : "border-eje-borde bg-white text-eje-tinta hover:border-eje-contorno oscuro:border-eje-celeste/15 oscuro:bg-eje-panel-2 oscuro:text-eje-contorno oscuro:hover:border-eje-celeste/40",
                  )}
                >
                  <input type="radio" name="asistente-plan" checked={marcada} onChange={() => onCambio({ modalidad: "hablahora", plan: id })} className="sr-only" />
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-doc-titulo text-lg font-bold">{plan.nombre}</span>
                    {marcada && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-eje-cobalto oscuro:text-eje-celeste-claro">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden /> {a.recomendado}
                      </span>
                    )}
                  </span>
                  <span>
                    <span className="block text-xs text-eje-tenue oscuro:text-eje-apagado">{a.cuota}</span>
                    <span className="text-xl font-bold tabular-nums">{fmt(precio.cuota)}</span>
                  </span>
                  <ul className="space-y-1 text-xs text-eje-gris oscuro:text-eje-contorno">
                    <li>{a.conversaciones(plan.conversaciones)}</li>
                    <li>{a.sitios(plan.sitios)}</li>
                    <li>
                      {a.canales}: {canalesOfrecidos(id).map((c) => a.canal[c]).join(", ")}
                    </li>
                    {plan.modulos && <li>{a.modulos}</li>}
                  </ul>
                  <span className="mt-auto space-y-0.5 border-t border-eje-linea pt-2 text-xs oscuro:border-eje-apagado/10">
                    <span className="flex justify-between gap-2">
                      <span>{a.implementacion}</span>
                      <span className="font-semibold tabular-nums">{fmt(precio.implementacion)}</span>
                    </span>
                    <span className="flex justify-between gap-2">
                      <span>{a.excedente}</span>
                      <span className="font-semibold tabular-nums">{fmt(precio.excedente)}</span>
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className="text-xs text-eje-tenue oscuro:text-eje-apagado">{a.notaPrecios}{CANALES.whatsapp.disponible && ` ${a.notaMeta}`}</p>
        </Seccion>
      )}
    </>
  );
}

export default function Survey({ params }: { params: ParamsDiagnostico }) {
  const proyectoId = useProyectoId(params);
  return proyectoId ? <SurveyProyecto proyectoId={proyectoId} /> : <EnlaceInvalido />;
}

function Centrado({ children }: { children: React.ReactNode }) {
  return <div className="grid min-h-screen place-items-center p-6 text-center">{children}</div>;
}

function SurveyProyecto({ proyectoId }: { proyectoId: number }) {
  const t = useT();
  const s = t.survey;
  const { idioma } = useIdioma();
  const a11y = useAccesibilidad();
  // Enlace enviado desde el CRM (/diagnostico/:id?lead=<uuid>): vincula la respuesta a ese lead.
  const leadId = useSearchParams().get("lead");
  const [datos, setDatos] = useState<RespuestaConfig | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [contacto, setContacto] = useState<DatosCliente>({ nombre: "", email: "", telefono: "" });
  const [r, setR] = useState<RespuestasSurvey>(RESPUESTAS_INICIALES);
  const [indice, setIndice] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const trampa = useRef<HTMLInputElement>(null);
  const tarjeta = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = leadId ? `?lead=${encodeURIComponent(leadId)}` : "";
    fetch(`/api/diagnostico/${proyectoId}/config${q}`, { cache: "no-store" })
      .then(async (res) => {
        const j = await res.json();
        if (!res.ok) throw new Error(res.status === 404 ? "no_disponible" : (j.error ?? `Error ${res.status}`));
        setDatos(j);
        // Enlace del CRM: prellena el nombre del negocio (editable) sin pisar lo que ya se haya escrito.
        const negocio: string | undefined = j.invitado?.negocio;
        if (negocio) setR((prev) => (prev.negocio.nombre_negocio ? prev : { ...prev, negocio: { ...prev.negocio, nombre_negocio: negocio } }));
      })
      .catch((e: Error) => setErrorCarga(e.message));
  }, [proyectoId, leadId]);

  // Config del idioma activo para mostrar textos; los valores guardados son siempre los de la config en español.
  const cfg = datos ? (idioma === "en" ? datos.config_en : datos.config) : null;
  const tr = useMemo(() => (datos && cfg ? traductor(datos.config, cfg) : (x: string) => x), [datos, cfg]);

  const pasos = useMemo(() => {
    const lista: { id: IdPaso; titulo: string }[] = [
      { id: "contacto", titulo: s.pasos.contacto },
      { id: "negocio", titulo: s.pasos.negocio },
    ];
    // Enlace válido del CRM: el negocio ya viene prellenado, así que se empieza por ahí (y el contacto, que
    // el consultor ya conoce, va después). Visitante anónimo: primero el contacto, como en cualquier formulario.
    if (datos?.invitado) lista.reverse();
    if (r.solicita_web) {
      lista.push(
        { id: "presencia", titulo: s.pasos.presencia },
        { id: "especialidades", titulo: cfg?.paso_4_especialidades.titulo_paso ?? "" },
        { id: "funcionalidades", titulo: s.pasos.funcionalidades },
      );
    }
    lista.push({ id: "automatizacion", titulo: s.pasos.automatizacion }, { id: "asistente", titulo: s.pasos.asistente });
    return lista;
  }, [r.solicita_web, cfg, s, datos?.invitado]);

  if (errorCarga) {
    return (
      <Centrado>
        <div>
          <p className="font-doc-titulo text-2xl font-bold text-eje-marino oscuro:text-eje-nieve">{errorCarga === "no_disponible" ? s.noDisponible : errorCarga}</p>
          <p className="mt-2 text-sm text-eje-tenue oscuro:text-eje-apagado">{s.revisarEnlace}</p>
        </div>
      </Centrado>
    );
  }
  if (!datos || !cfg) return <Cargando />;

  const base = datos.config; // canónica: de aquí salen los valores que se guardan
  const paso = pasos[Math.min(indice, pasos.length - 1)];
  const esUltimo = indice >= pasos.length - 1;
  const porcentaje = enviado ? 100 : Math.round((indice / pasos.length) * 100);
  const set = <K extends keyof RespuestasSurvey>(k: K, v: RespuestasSurvey[K]) => setR((x) => ({ ...x, [k]: v }));
  const setNegocio = (v: Partial<RespuestasSurvey["negocio"]>) => setR((x) => ({ ...x, negocio: { ...x.negocio, ...v } }));
  const setPresencia = (v: Partial<NonNullable<RespuestasSurvey["presencia"]>>) => setR((x) => ({ ...x, presencia: { ...x.presencia!, ...v } }));
  const setFunc = (v: Partial<NonNullable<RespuestasSurvey["funcionalidades"]>>) =>
    setR((x) => ({ ...x, funcionalidades: { ...x.funcionalidades!, ...v } }));
  const nombres = (l: { nombre: string }[]) => l.map((x) => x.nombre);
  const agencia = datos.agencia;

  const irA = (n: number) => {
    setError(null);
    setIndice(n);
    tarjeta.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const validar = () => {
    const codigo = paso.id === "contacto" ? errorContacto(contacto) : paso.id === "negocio" ? errorNegocio(r) : esUltimo ? errorServicios(r) : null;
    return codigo ? t.errores[codigo] : null;
  };

  const siguiente = async () => {
    const err = validar();
    if (err) return setError(err);
    if (!esUltimo) return irA(indice + 1);

    setEnviando(true);
    setError(null);
    try {
      const res = await fetch(`/api/diagnostico/${proyectoId}/envios`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datos_cliente: contacto, respuestas_survey: { ...r, idioma }, lead_id: leadId, sitio_web_url: trampa.current?.value ?? "" }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
      setEnviado(true);
    } catch (e) {
      setError(s.noEnviado((e as Error).message));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <div className={cx("flex min-h-screen flex-col bg-eje-hielo oscuro:bg-eje-noche", a11y.clases)} style={a11y.estilo}>
        {/* Cabecera opaca (sin desenfoque): marca de la agencia + título de la consultoría del nicho. */}
        <header className="border-b border-eje-borde bg-white oscuro:border-eje-celeste/15 oscuro:bg-eje-marino print:hidden">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              {/* eslint-disable @next/next/no-img-element -- data URLs de Configuración */}
              {agencia?.logo && (
                <img
                  src={agencia.logo}
                  alt=""
                  className={cx("size-10 shrink-0 rounded-lg object-contain", agencia.logo_oscuro ? "oscuro:hidden" : "oscuro:ring-1 oscuro:ring-eje-celeste/30")}
                />
              )}
              {/* Versión para fondo oscuro (Configuración → Logo para fondo oscuro), solo en modo oscuro. */}
              {agencia?.logo_oscuro && <img src={agencia.logo_oscuro} alt="" className="hidden size-10 shrink-0 rounded-lg object-contain oscuro:block" />}
              {/* eslint-enable @next/next/no-img-element */}
              <div className="min-w-0">
                <p className="truncate font-doc-titulo text-lg font-bold tracking-tight text-eje-marino oscuro:text-eje-nieve">
                  {agencia?.nombre_comercial || cfg.branding.titulo_header}
                </p>
                <p className="truncate text-sm text-eje-tenue oscuro:text-eje-apagado">
                  {agencia?.nombre_comercial ? `${cfg.branding.titulo_header} · ${cfg.branding.subtitulo_header}` : cfg.branding.subtitulo_header}
                </p>
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <SelectorIdioma variante="claro" />
              <BotonTema />
              <Link
                href={`/diagnostico/${proyectoId}/admin`}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-eje-contorno px-3 text-sm font-medium text-eje-marino transition hover:bg-eje-hielo oscuro:border-eje-celeste/25 oscuro:text-eje-contorno oscuro:hover:bg-eje-panel-3"
              >
                <LockKeyhole className="size-3.5" /> {s.admin}
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 pb-24 sm:py-12">
          {datos.invitado && !enviado && (
            <p className="mb-6 rounded-lg border border-eje-contorno bg-eje-hielo px-4 py-3 text-sm text-eje-marino oscuro:border-eje-celeste/25 oscuro:bg-eje-panel-3 oscuro:text-eje-nieve">
              {s.preparadoPara(datos.invitado.negocio, datos.invitado.nombre)}
            </p>
          )}
          {/* Stepper + barra de progreso */}
          <div className="mb-8" aria-label={s.progreso}>
            <ol className="mb-4 flex items-start">
              {pasos.map((p, n) => {
                const hecho = enviado || n < indice;
                const actual = !enviado && n === indice;
                return (
                  <li key={p.id} className="flex flex-1 flex-col items-center gap-1.5 text-center">
                    <button
                      type="button"
                      disabled={!hecho || enviado}
                      onClick={() => irA(n)}
                      aria-current={actual ? "step" : undefined}
                      aria-label={`${n + 1}. ${p.titulo}`}
                      className={cx(
                        "grid size-8 place-items-center rounded-full border-2 text-sm font-semibold transition",
                        hecho && "a11y-relleno border-eje-cobalto bg-eje-cobalto text-white oscuro:border-eje-celeste",
                        actual && "border-eje-cobalto bg-white text-eje-cobalto oscuro:border-eje-celeste oscuro:bg-eje-marino oscuro:text-eje-celeste-claro",
                        !hecho && !actual && "border-eje-contorno bg-white text-eje-tenue oscuro:border-eje-apagado/40 oscuro:bg-eje-marino oscuro:text-eje-apagado",
                      )}
                    >
                      {hecho ? <Check className="size-4" strokeWidth={3} /> : n + 1}
                    </button>
                    <span className={cx("hidden text-xs leading-tight sm:block", actual ? "font-semibold text-eje-marino oscuro:text-eje-nieve" : "text-eje-tenue oscuro:text-eje-apagado")}>
                      {p.titulo}
                    </span>
                  </li>
                );
              })}
            </ol>
            <div className="flex items-center gap-3">
              <div
                role="progressbar"
                aria-valuenow={porcentaje}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={s.progreso}
                className="h-2 flex-1 overflow-hidden rounded-full bg-eje-borde oscuro:bg-eje-panel-3"
              >
                <div
                  className="a11y-relleno h-full rounded-full bg-gradient-to-r from-eje-cobalto to-eje-celeste transition-[width] duration-500 ease-out motion-reduce:transition-none"
                  style={{ width: `${porcentaje}%` }}
                />
              </div>
              <span className="w-11 text-right text-sm font-semibold tabular-nums text-eje-gris oscuro:text-eje-contorno">{porcentaje}%</span>
            </div>
          </div>

          <div ref={tarjeta} className="scroll-mt-6 rounded-lg border border-eje-borde bg-white p-6 sm:p-8 oscuro:border-eje-celeste/15 oscuro:bg-eje-marino oscuro:shadow-[0_8px_24px_-4px_rgba(0,0,0,0.45)]">
            {enviado ? (
              <div className="py-8 text-center" role="status">
                <CheckCircle2 className="mx-auto mb-4 size-12 text-emerald-700 oscuro:text-emerald-400" />
                <h1 className="font-doc-titulo text-3xl font-extrabold tracking-tight text-eje-marino oscuro:text-eje-nieve">{s.gracias(contacto.nombre.split(" ")[0])}</h1>
                <p className="mx-auto mt-3 max-w-md text-eje-gris oscuro:text-eje-contorno">
                  {s.recibido1} <strong>{contacto.email}</strong> {s.recibido2} <strong>{s.horas}</strong>.
                </p>
              </div>
            ) : (
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  siguiente();
                }}
              >
                <p className="text-xs font-semibold tracking-wider text-eje-cobalto uppercase oscuro:text-eje-celeste">{s.pasoDe(indice + 1, pasos.length)}</p>
                <h1 className="mt-1 mb-6 font-doc-titulo text-2xl font-bold tracking-tight text-eje-marino sm:text-3xl oscuro:text-eje-nieve">{paso.titulo}</h1>

                {/* Honeypot: invisible para personas, los bots lo rellenan. */}
                <input ref={trampa} name="sitio_web_url" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

                <div className="space-y-5">
                  {paso.id === "contacto" && (
                    <>
                      <Texto etiqueta={s.nombre} requerido autoComplete="name" valor={contacto.nombre} onCambio={(v) => setContacto({ ...contacto, nombre: v })} />
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Texto etiqueta={s.email} requerido type="email" autoComplete="email" valor={contacto.email} onCambio={(v) => setContacto({ ...contacto, email: v })} />
                        <Texto etiqueta={s.telefono} requerido type="tel" autoComplete="tel" valor={contacto.telefono} onCambio={(v) => setContacto({ ...contacto, telefono: v })} />
                      </div>
                    </>
                  )}

                  {paso.id === "negocio" && (
                    <>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Texto etiqueta={cfg.paso_2_negocio.etiqueta_nombre_negocio} requerido autoComplete="organization" valor={r.negocio.nombre_negocio} onCambio={(v) => setNegocio({ nombre_negocio: v })} />
                        <Texto etiqueta={s.razonSocial} valor={r.negocio.razon_social} onCambio={(v) => setNegocio({ razon_social: v })} />
                      </div>
                      <Texto etiqueta={s.direccion} placeholder={cfg.paso_2_negocio.placeholder_direccion} autoComplete="street-address" valor={r.negocio.direccion} onCambio={(v) => setNegocio({ direccion: v })} />
                      <Texto etiqueta={s.horario} placeholder={s.horarioEj} valor={r.negocio.horario} onCambio={(v) => setNegocio({ horario: v })} />
                      <Seccion titulo={s.publico}>
                        <Multiple opciones={base.paso_2_negocio.opciones_publico_objetivo} etiqueta={tr} valor={r.negocio.publico_objetivo} onCambio={(v) => setNegocio({ publico_objetivo: v })} />
                      </Seccion>
                      <Interruptor activo={r.solicita_web} onCambio={(v) => set("solicita_web", v)} titulo={s.solicitarWeb} descripcion={s.solicitarWebDesc} />
                    </>
                  )}

                  {paso.id === "presencia" && r.presencia && (
                    <>
                      <Seccion titulo={s.tieneDominio}>
                        <div className="grid grid-cols-2 gap-2">
                          {[true, false].map((v) => (
                            <Opcion key={String(v)} tipo="radio" nombre="dominio" marcada={r.presencia!.tiene_dominio === v} onCambio={() => setPresencia({ tiene_dominio: v })}>
                              {v ? s.si : s.no}
                            </Opcion>
                          ))}
                        </div>
                        {r.presencia.tiene_dominio && (
                          <input aria-label={s.dominio} placeholder={s.dominioEj} value={r.presencia.dominio} onChange={(e) => setPresencia({ dominio: e.target.value })} className={CLASE_INPUT} />
                        )}
                      </Seccion>
                      <Texto etiqueta={s.correoCorp} type="email" placeholder={s.correoCorpEj} ayuda={s.correoCorpAyuda} valor={r.presencia.correo_corporativo} onCambio={(v) => setPresencia({ correo_corporativo: v })} />
                      <Seccion titulo={s.tono}>
                        <div className="grid gap-2 sm:grid-cols-3">
                          {TONOS_MARCA.map((tono) => (
                            <Opcion key={tono} tipo="radio" nombre="tono" marcada={r.presencia!.tono_marca === tono} onCambio={() => setPresencia({ tono_marca: tono })}>
                              {s.tonos[tono]}
                            </Opcion>
                          ))}
                        </div>
                      </Seccion>
                      <Texto etiqueta={s.paleta} placeholder={cfg.paso_3_presencia.hint_paleta_colores} valor={r.presencia.paleta_colores} onCambio={(v) => setPresencia({ paleta_colores: v })} />
                    </>
                  )}

                  {paso.id === "especialidades" && (
                    <Seccion titulo={s.todasApliquen}>
                      <Multiple opciones={base.paso_4_especialidades.opciones} etiqueta={tr} valor={r.especialidades ?? []} onCambio={(v) => set("especialidades", v)} />
                    </Seccion>
                  )}

                  {paso.id === "funcionalidades" && r.funcionalidades && (
                    <>
                      <Seccion titulo={s.funcWeb}>
                        <Multiple opciones={nombres(base.paso_5_funcionalidades.addons_web)} etiqueta={tr} valor={r.funcionalidades.addons_web} onCambio={(v) => setFunc({ addons_web: v })} />
                      </Seccion>
                      <Seccion titulo={s.pasarelas}>
                        <Multiple opciones={base.paso_5_funcionalidades.pasarelas_pago} etiqueta={tr} valor={r.funcionalidades.pasarelas_pago} onCambio={(v) => setFunc({ pasarelas_pago: v })} />
                      </Seccion>
                      <Seccion titulo={s.modulosIa}>
                        <Multiple opciones={nombres(base.paso_5_funcionalidades.modulos_ia)} etiqueta={tr} valor={r.funcionalidades.modulos_ia} onCambio={(v) => setFunc({ modulos_ia: v })} />
                      </Seccion>
                    </>
                  )}

                  {paso.id === "automatizacion" && (
                    <>
                      <Interruptor activo={r.solicita_automatizacion} onCambio={(v) => set("solicita_automatizacion", v)} titulo={s.solicitarAuto} descripcion={s.solicitarAutoDesc} />
                      {r.solicita_automatizacion && (
                        <Seccion titulo={s.queProcesos}>
                          <Multiple
                            opciones={nombres(base.paso_6_automatizacion.procesos_operativos)}
                            etiqueta={tr}
                            valor={r.procesos_operativos ?? []}
                            onCambio={(v) => set("procesos_operativos", v)}
                          />
                        </Seccion>
                      )}
                    </>
                  )}

                  {paso.id === "asistente" && <PasoAsistente r={r} moneda={base.branding.moneda} onCambio={(v) => set("asistente", v)} />}
                </div>

                {error && (
                  <p role="alert" className="mt-6 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 oscuro:border-red-400/40 oscuro:bg-red-500/10 oscuro:text-red-300">
                    {error}
                  </p>
                )}

                <div className="mt-8 flex items-center justify-between gap-3 border-t border-eje-linea pt-6 oscuro:border-eje-apagado/10">
                  <button
                    type="button"
                    onClick={() => irA(indice - 1)}
                    disabled={indice === 0 || enviando}
                    className="inline-flex items-center gap-2 rounded px-4 py-2.5 text-sm font-semibold text-eje-gris transition hover:bg-eje-hielo disabled:invisible oscuro:text-eje-contorno oscuro:hover:bg-eje-panel-3"
                  >
                    <ArrowLeft className="size-4" /> {s.atras}
                  </button>
                  <button
                    type="submit"
                    disabled={enviando}
                    className="inline-flex items-center gap-2 rounded bg-eje-cobalto px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-eje-cobalto-hover focus-visible:ring-2 focus-visible:ring-eje-cobalto focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60 oscuro:border oscuro:border-white/10 oscuro:text-eje-nieve oscuro:hover:bg-eje-cobalto-hover-oscuro oscuro:focus-visible:ring-eje-celeste oscuro:focus-visible:ring-offset-eje-marino"
                  >
                    {enviando ? <Loader2 className="size-4 animate-spin" /> : esUltimo ? <Send className="size-4" /> : null}
                    {esUltimo ? s.enviar : s.siguiente}
                    {!esUltimo && <ArrowRight className="size-4" />}
                  </button>
                </div>
              </form>
            )}

            <p className="mt-8 border-t border-eje-linea pt-4 text-center text-xs leading-relaxed text-eje-tenue oscuro:border-eje-apagado/10 oscuro:text-eje-apagado">
              {cfg.branding.aviso_legal_pie}
            </p>
          </div>
        </main>
      </div>

      <MenuAccesibilidad ajustes={a11y.ajustes} onCambio={a11y.setAjustes} />
    </>
  );
}
