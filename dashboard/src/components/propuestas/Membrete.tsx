// Membrete, firma y pie de las propuestas (plantilla y personalizada), con el estilo de la marca
// Eje Operativo (marca/DESIGN-eje-operativo-light.md). Siempre sobre papel blanco
// (igual en pantalla y en el PDF); los textos van en el idioma del documento, no en el de la interfaz.
import { coloresDocumento, type Agencia } from "@/lib/propuestas/comun";

export interface Destinatario {
  empresa: string;
  razon_social?: string | null;
  contacto?: string | null;
  email?: string | null;
  telefono?: string | null;
}

const T = {
  es: { propuesta: "Propuesta comercial", para: "Preparada para", fecha: "Fecha", validez: "Válida hasta", numero: "Nº", sinLogo: "Logo", porCliente: "Por el cliente", porAgencia: "Por la agencia", nombre: "Nombre", cargo: "Cargo", firma: "Firma", fechaFirma: "Fecha", confidencial: "Documento confidencial. Su contenido no debe reproducirse sin autorización expresa." },
  en: { propuesta: "Commercial proposal", para: "Prepared for", fecha: "Date", validez: "Valid until", numero: "No.", sinLogo: "Logo", porCliente: "For the client", porAgencia: "For the agency", nombre: "Name", cargo: "Title", firma: "Signature", fechaFirma: "Date", confidencial: "Confidential document. Its content may not be reproduced without express authorization." },
};

const fechaLarga = (d: Date, idioma: "es" | "en") => d.toLocaleDateString(idioma === "en" ? "en-US" : "es", { day: "numeric", month: "long", year: "numeric" });
const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "·";

/** Colores del documento como CSS vars: --marca (títulos, barra del membrete, total) y --acento
 *  (barras de sección, destacados, etiquetas). Los usan el membrete, la firma y el Markdown. */
export const estiloMarca = (a: Agencia) => {
  const { marca, acento } = coloresDocumento(a);
  return { ["--marca" as string]: marca, ["--acento" as string]: acento };
};

/** Texto seguro dentro de un string CSS (content: "..."). */
const cssTexto = (t: string) => t.replace(/[\\"]/g, "\\$&").replace(/[\r\n]+/g, " ");

/**
 * CSS de impresión inyectado tal cual (sin pasar por el compilador de Tailwind, que lo eliminaría):
 * - encabezado vacío y pie propio en cada página → Chrome y Edge dejan de imprimir los suyos (fecha,
 *   título, "about:blank", URL) aunque la casilla "Encabezados y pies de página" esté marcada;
 * - colores y fondos aunque "Gráficos de fondo" esté desmarcado.
 * Pie: `izquierda` (agencia · nº) y "Página X de Y".
 */
export function EstiloImpresion({ izquierda, idioma }: { izquierda?: string; idioma: "es" | "en" }) {
  const pagina = idioma === "en" ? ["Page ", " of "] : ["Página ", " de "];
  const fuente = "font: 9px/1 system-ui, sans-serif; color: #64748b;";
  const css = `@media print {
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  @page {
    @top-left { content: ""; } @top-center { content: ""; } @top-right { content: ""; }
    @bottom-left { content: "${cssTexto(izquierda ?? "")}"; ${fuente} }
    @bottom-right { content: "${pagina[0]}" counter(page) "${pagina[1]}" counter(pages); ${fuente} }
  }
}`;
  return <style>{css}</style>;
}

function PiePagina({ agencia, numero, idioma }: { agencia: Agencia; numero?: string; idioma: "es" | "en" }) {
  const izquierda = [agencia.nombre_comercial, numero && `${T[idioma].numero} ${numero}`].filter(Boolean).join(" · ");
  return <EstiloImpresion izquierda={izquierda} idioma={idioma} />;
}

export function Membrete({ agencia, para, fecha, numero, idioma }: { agencia: Agencia; para: Destinatario; fecha: Date; numero?: string; idioma: "es" | "en" }) {
  const t = T[idioma];
  const validez = new Date(fecha.getTime() + (agencia.validez_dias || 30) * 86_400_000);
  const datosAgencia = [
    agencia.razon_social && agencia.razon_social !== agencia.nombre_comercial ? agencia.razon_social : null,
    agencia.identificador_fiscal,
    agencia.direccion,
    [agencia.email, agencia.telefonos].filter(Boolean).join(" · ") || null,
    agencia.web,
  ].filter(Boolean) as string[];

  return (
    <header className="mb-8 font-doc break-inside-avoid">
      <PiePagina agencia={agencia} numero={numero} idioma={idioma} />
      <div className="flex items-start justify-between gap-6 border-b-4 border-(--marca) pb-5">
        {/* Agencia */}
        <div className="flex min-w-0 items-start gap-4">
          {agencia.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL: next/image no aporta nada aquí
            <img src={agencia.logo} alt={agencia.nombre_comercial ?? "Logo"} className="max-h-16 max-w-40 object-contain" />
          ) : (
            <div
              className={`grid size-14 shrink-0 place-items-center rounded-lg border-2 border-dashed border-eje-borde text-xs font-semibold text-eje-tenue ${agencia.nombre_comercial ? "" : "print:hidden"}`}
              title={idioma === "en" ? "Add your logo in Settings" : "Añade tu logo en Configuración"}
            >
              {agencia.nombre_comercial ? iniciales(agencia.nombre_comercial) : t.sinLogo}
            </div>
          )}
          <div className="min-w-0 text-xs leading-relaxed text-eje-gris">
            {agencia.nombre_comercial ? (
              <p className="font-doc-titulo text-xl font-bold tracking-tight text-(--marca)">{agencia.nombre_comercial}</p>
            ) : (
              <p className="text-eje-tenue italic print:hidden">{idioma === "en" ? "Agency details: fill them in Settings" : "Datos de la agencia: complétalos en Configuración"}</p>
            )}
            {agencia.lema && <p className="mb-1 text-[11px] font-medium tracking-wider text-eje-tenue uppercase">{agencia.lema}</p>}
            {datosAgencia.map((d) => (
              <p key={d}>{d}</p>
            ))}
          </div>
        </div>
        {/* Documento */}
        <div className="shrink-0 text-right text-xs leading-relaxed text-eje-gris tabular-nums">
          <p className="mb-1 text-[11px] font-semibold tracking-wider text-(--acento) uppercase">{t.propuesta}</p>
          {numero && (
            <p>
              {t.numero} <span className="font-semibold text-eje-tinta">{numero}</span>
            </p>
          )}
          <p>
            {t.fecha}: {fechaLarga(fecha, idioma)}
          </p>
          <p>
            {t.validez}: {fechaLarga(validez, idioma)}
          </p>
        </div>
      </div>
      {/* Destinatario */}
      <div className="mt-4 rounded-lg border border-eje-borde bg-eje-hielo px-4 py-3 text-sm">
        <p className="text-[11px] font-semibold tracking-wider text-eje-gris uppercase">{t.para}</p>
        <p className="font-doc-titulo font-bold text-(--marca)">
          {para.empresa}
          {para.razon_social && para.razon_social !== para.empresa ? <span className="font-doc font-normal text-eje-gris"> · {para.razon_social}</span> : null}
        </p>
        <p className="text-eje-gris">{[para.contacto, para.email, para.telefono].filter(Boolean).join(" · ")}</p>
      </div>
    </header>
  );
}

export function FirmaYPie({ agencia, para, idioma }: { agencia: Agencia; para: Destinatario; idioma: "es" | "en" }) {
  const t = T[idioma];
  const linea = <span className="inline-block w-40 border-b border-eje-tenue" />;
  const col = (titulo: string, nombre: string | null | undefined, cargo: string | null | undefined, empresa: string | null | undefined) => (
    <div className="flex-1 rounded-lg border border-eje-borde p-4 text-sm text-eje-tinta">
      <p className="mb-3 text-[11px] font-semibold tracking-wider text-(--acento) uppercase">{titulo}</p>
      {empresa && <p className="mb-2 font-doc-titulo font-bold text-(--marca)">{empresa}</p>}
      <p className="mb-2">
        {t.nombre}: {nombre || linea}
      </p>
      <p className="mb-2">
        {t.cargo}: {cargo || linea}
      </p>
      <p className="mb-2">
        {t.firma}: {linea}
      </p>
      <p>
        {t.fechaFirma}: {linea}
      </p>
    </div>
  );
  return (
    <footer className="mt-10 font-doc break-inside-avoid">
      <div className="flex flex-col gap-4 sm:flex-row print:flex-row">
        {col(t.porCliente, para.contacto, null, para.razon_social || para.empresa)}
        {col(t.porAgencia, agencia.firmante_nombre, agencia.firmante_cargo, agencia.razon_social || agencia.nombre_comercial)}
      </div>
      <p className="mt-6 border-t border-eje-borde pt-3 text-center text-[11px] text-eje-tenue">{agencia.nota_confidencialidad || t.confidencial}</p>
    </footer>
  );
}
