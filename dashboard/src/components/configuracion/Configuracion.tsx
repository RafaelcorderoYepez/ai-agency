"use client";

import { ImageUp, Loader2, LogOut, Save, Settings, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AGENCIA_VACIA, coloresDocumento, type Agencia } from "@/lib/propuestas/comun";
import { SelectorIdioma, useT } from "@/lib/i18n/idioma";
import { NavPrincipal } from "../crm/Crm";
import { BOTON_NEON, BOTON_PRIMARIO, INPUT_NEON } from "../diagnostico/estilosConsultor";
import Markdown from "../diagnostico/Markdown";
import { estiloMarca, FirmaYPie, Membrete } from "../propuestas/Membrete";
import { invalidarAgencia } from "../propuestas/useAgencia";
import { cx } from "../ui";

const MAX_LOGO_BYTES = 300 * 1024;

function Grupo({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-borde bg-panel/80 p-5">
      <h2 className="text-sm font-semibold tracking-wide text-slate-200 uppercase">{titulo}</h2>
      {ayuda && <p className="mt-1 text-xs text-slate-500">{ayuda}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Campo({ etiqueta, ancho, children }: { etiqueta: string; ancho?: boolean; children: React.ReactNode }) {
  return (
    <label className={cx("block", ancho && "sm:col-span-2")}>
      <span className="mb-1 block text-xs text-slate-400">{etiqueta}</span>
      {children}
    </label>
  );
}

export default function Configuracion() {
  const router = useRouter();
  const t = useT();
  const c = t.config;
  const [a, setA] = useState<Agencia | null>(null);
  const [original, setOriginal] = useState<Agencia | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    fetch("/api/agencia", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return router.replace("/login?siguiente=%2Fconfiguracion");
        const j = await r.json();
        const datos = { ...AGENCIA_VACIA, ...j };
        setA(datos);
        setOriginal(datos);
        if (j.aviso) setAviso({ ok: false, texto: j.aviso });
      })
      .catch((e: Error) => setAviso({ ok: false, texto: e.message }));
  }, [router]);

  if (!a) {
    return (
      <div className="grid min-h-screen place-items-center text-emerald-300">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  const set = <K extends keyof Agencia>(k: K, v: Agencia[K]) => setA((x) => ({ ...x!, [k]: v }));
  const texto = (k: keyof Agencia, etiqueta: string, opciones: { ancho?: boolean; placeholder?: string; tipo?: string } = {}) => (
    <Campo etiqueta={etiqueta} ancho={opciones.ancho}>
      <input
        type={opciones.tipo ?? "text"}
        value={(a[k] as string | null) ?? ""}
        placeholder={opciones.placeholder}
        onChange={(e) => set(k, (e.target.value || null) as never)}
        className={INPUT_NEON}
      />
    </Campo>
  );
  const sinGuardar = JSON.stringify(a) !== JSON.stringify(original);

  const subirLogo = (campo: "logo" | "logo_oscuro", archivo: File | undefined) => {
    if (!archivo) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(archivo.type)) return setAviso({ ok: false, texto: c.logoFormato });
    if (archivo.size > MAX_LOGO_BYTES) return setAviso({ ok: false, texto: c.logoGrande });
    const lector = new FileReader();
    lector.onload = () => set(campo, String(lector.result));
    lector.readAsDataURL(archivo);
  };

  // Logo principal (documentos y survey en claro) o versión para fondo oscuro (survey en modo oscuro).
  const campoLogo = (campo: "logo" | "logo_oscuro") => {
    const oscuro = campo === "logo_oscuro";
    const valor = a[campo];
    return (
      <Campo etiqueta={oscuro ? c.logoOscuro : c.logo} ancho>
        <div className="flex flex-wrap items-center gap-3">
          <div className={cx("grid h-16 w-40 place-items-center rounded-lg border border-borde p-1", oscuro ? "bg-[#091929]" : "bg-white")}>
            {valor ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URL
              <img src={valor} alt="" className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="text-xs text-slate-400">{c.sinLogo}</span>
            )}
          </div>
          <label className={cx(BOTON_NEON, "cursor-pointer")}>
            <ImageUp className="size-4" /> {c.subirLogo}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => subirLogo(campo, e.target.files?.[0])} />
          </label>
          {valor && (
            <button type="button" onClick={() => set(campo, null)} className="inline-flex items-center gap-1 text-xs text-rose-300/80 hover:text-rose-300">
              <Trash2 className="size-3.5" /> {c.quitarLogo}
            </button>
          )}
        </div>
        <span className="mt-1 block text-[11px] text-slate-500">{oscuro ? c.logoOscuroAyuda : c.logoAyuda}</span>
      </Campo>
    );
  };

  const guardar = async () => {
    setGuardando(true);
    setAviso(null);
    try {
      const r = await fetch("/api/agencia", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(a) });
      if (r.status === 401) return router.replace("/login?siguiente=%2Fconfiguracion");
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`);
      const datos = { ...AGENCIA_VACIA, ...j };
      setA(datos);
      setOriginal(datos);
      invalidarAgencia();
      setAviso(j.aviso ? { ok: false, texto: j.aviso } : { ok: true, texto: c.guardado });
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  };

  const ejemplo = { empresa: c.ejemploEmpresa, contacto: c.ejemploContacto, email: "contacto@ejemplo.com", telefono: "+56 9 1234 5678" };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-borde bg-fondo/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-malla-insignia ring-1 ring-emerald-500/40 shadow-[0_0_16px_-2px_rgba(16,185,129,0.35)]">
              <Settings className="size-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg leading-tight font-bold text-white">{c.titulo}</h1>
              <p className="text-xs text-slate-400">{c.subtitulo}</p>
            </div>
          </div>
          <NavPrincipal activa="configuracion" />
          <div className="ml-auto flex items-center gap-2">
            <SelectorIdioma variante="neon" />
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/diagnostico/sesion", { method: "DELETE" });
                router.replace("/login");
              }}
              className="grid size-10 place-items-center rounded-xl border border-borde text-slate-200 transition hover:border-emerald-400"
              title={t.comun.cerrarSesion}
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1600px] flex-1 items-start gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {aviso && (
            <p className={cx("rounded-xl border px-4 py-3 text-sm break-words", aviso.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : "border-rose-500/40 bg-rose-500/10 text-rose-200")}>
              {aviso.texto}
            </p>
          )}

          <Grupo titulo={c.identidad} ayuda={c.identidadAyuda}>
            {texto("nombre_comercial", c.nombreComercial)}
            {texto("lema", c.lema)}
            {campoLogo("logo")}
            {campoLogo("logo_oscuro")}
            {(["color_marca", "color_acento"] as const).map((campo) => {
              const efectivo = coloresDocumento(a)[campo === "color_marca" ? "marca" : "acento"];
              const etiqueta = campo === "color_marca" ? c.color : c.colorAcento;
              return (
                <Campo key={campo} etiqueta={etiqueta}>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={efectivo}
                      onChange={(e) => set(campo, e.target.value)}
                      className="h-10 w-14 cursor-pointer rounded-lg border border-borde bg-transparent"
                      aria-label={etiqueta}
                    />
                    <input value={a[campo] ?? ""} placeholder={efectivo} onChange={(e) => set(campo, e.target.value || null)} className={cx(INPUT_NEON, "w-32 font-mono")} />
                  </div>
                  <span className="mt-1 block text-[11px] text-slate-500">{campo === "color_marca" ? c.colorAyuda : c.colorAcentoAyuda}</span>
                </Campo>
              );
            })}
          </Grupo>

          <Grupo titulo={c.legal}>
            {texto("razon_social", c.razonSocial)}
            {texto("identificador_fiscal", c.identificadorFiscal, { placeholder: "RUT / RUC / NIT" })}
            {texto("direccion", c.direccion, { ancho: true })}
          </Grupo>

          <Grupo titulo={c.contacto}>
            {texto("email", c.email, { tipo: "email" })}
            {texto("telefonos", c.telefonos, { placeholder: "+56 9 …, +51 9 …" })}
            {texto("web", c.web, { ancho: true, placeholder: "https://" })}
          </Grupo>

          <Grupo titulo={c.propuestas} ayuda={c.propuestasAyuda}>
            {texto("firmante_nombre", c.firmanteNombre)}
            {texto("firmante_cargo", c.firmanteCargo)}
            <Campo etiqueta={c.validez}>
              <input type="number" min={1} max={365} value={a.validez_dias} onChange={(e) => set("validez_dias", Number(e.target.value) || 30)} className={cx(INPUT_NEON, "w-28")} />
            </Campo>
            <Campo etiqueta={c.nota} ancho>
              <textarea rows={2} value={a.nota_confidencialidad ?? ""} placeholder={c.notaPlaceholder} onChange={(e) => set("nota_confidencialidad", e.target.value || null)} className={INPUT_NEON} />
            </Campo>
          </Grupo>

          <div className="flex justify-end">
            <button type="button" onClick={guardar} disabled={guardando || !sinGuardar} className={BOTON_PRIMARIO}>
              {guardando ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} {c.guardar}
            </button>
          </div>
        </div>

        {/* Vista previa en vivo del membrete y la firma */}
        <div className="xl:sticky xl:top-24">
          <p className="mb-2 text-xs font-semibold tracking-wide text-emerald-300 uppercase">{c.vistaPrevia}</p>
          <div className="rounded-xl bg-white px-6 py-6 shadow-2xl shadow-black/40" style={estiloMarca(a)}>
            <Membrete agencia={a} para={ejemplo} fecha={new Date()} numero="P-EJEMPLO" idioma={t.locale === "en" ? "en" : "es"} />
            <Markdown texto={`## 1. ${c.seccionEjemplo}\n\n${c.textoEjemplo}`} />
            <FirmaYPie agencia={a} para={ejemplo} idioma={t.locale === "en" ? "en" : "es"} />
          </div>
        </div>
      </main>
    </div>
  );
}
