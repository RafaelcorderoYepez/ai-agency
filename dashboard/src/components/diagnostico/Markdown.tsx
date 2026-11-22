// Renderizador mínimo del Markdown que genera lib/diagnostico/documentos.ts.
// Produce elementos React (nunca HTML crudo): los documentos contienen texto escrito por
// visitantes del survey público, así que no hay forma de inyectar HTML o scripts.
// Se pinta siempre sobre hoja blanca (igual que el PDF): por eso no usa variantes de modo oscuro.
import { Fragment, type ReactNode } from "react";

function inline(texto: string, clave: string): ReactNode[] {
  const nodos: ReactNode[] = [];
  const re = /\\([\\`*_|#])|`([^`]+)`|\*\*(.+?)\*\*|(?<![\w\\])_(.+?)_(?!\w)/g;
  let ultimo = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(texto))) {
    if (m.index > ultimo) nodos.push(texto.slice(ultimo, m.index));
    const k = `${clave}-${i++}`;
    if (m[1]) nodos.push(m[1]);
    else if (m[2]) nodos.push(<code key={k} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.85em]">{m[2]}</code>);
    else if (m[3]) nodos.push(<strong key={k} className="font-semibold">{inline(m[3], k)}</strong>);
    else if (m[4]) nodos.push(<em key={k}>{inline(m[4], k)}</em>);
    ultimo = re.lastIndex;
  }
  if (ultimo < texto.length) nodos.push(texto.slice(ultimo));
  return nodos;
}

const celdas = (fila: string) =>
  fila.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim());

export default function Markdown({ texto }: { texto: string }) {
  const lineas = texto.replace(/\r\n/g, "\n").split("\n");
  const bloques: ReactNode[] = [];
  let i = 0;
  let k = 0;

  while (i < lineas.length) {
    const linea = lineas[i];
    const key = `b${k++}`;

    if (!linea.trim()) {
      i++;
    } else if (linea.trim() === "\\pagebreak") {
      // Salto de página al imprimir (en pantalla, una separación discreta).
      bloques.push(<div key={key} className="my-6 border-t border-dashed border-slate-200 break-before-page print:my-0 print:border-0" />);
      i++;
    } else if (linea.startsWith("```")) {
      const codigo: string[] = [];
      i++;
      while (i < lineas.length && !lineas[i].startsWith("```")) codigo.push(lineas[i++]);
      i++;
      bloques.push(
        <pre key={key} className="my-4 overflow-x-auto rounded-lg bg-slate-100 p-4 font-mono text-xs leading-relaxed">
          {codigo.join("\n")}
        </pre>,
      );
    } else if (/^#{1,3} /.test(linea)) {
      const nivel = linea.match(/^#+/)![0].length;
      const contenido = inline(linea.replace(/^#+ /, ""), key);
      bloques.push(
        nivel === 1 ? (
          <h1 key={key} className="mt-2 mb-4 font-display text-3xl font-semibold tracking-tight">{contenido}</h1>
        ) : nivel === 2 ? (
          // Barra con el color de la marca (CSS var --marca del documento) para separar bien las secciones.
          <h2
            key={key}
            className="mt-10 mb-4 border-l-4 bg-slate-50 py-1.5 pl-3 font-display text-xl font-semibold break-after-avoid"
            style={{ borderColor: "var(--marca, #1d4ed8)" }}
          >
            {contenido}
          </h2>
        ) : (
          <h3 key={key} className="mt-5 mb-2 text-base font-semibold break-after-avoid">{contenido}</h3>
        ),
      );
      i++;
    } else if (/^---+\s*$/.test(linea)) {
      bloques.push(<hr key={key} className="my-6 border-slate-200" />);
      i++;
    } else if (linea.startsWith("|")) {
      const filas: string[] = [];
      while (i < lineas.length && lineas[i].startsWith("|")) filas.push(lineas[i++]);
      const [cabecera, separador, ...cuerpo] = filas;
      const alinear = celdas(separador ?? "").map((s) => (s.endsWith(":") ? "text-right" : "text-left"));
      // Columnas de textos cortos (fases, fechas, montos): sin saltos de línea, para que
      // "Semanas 3 a 4" o "1.500.000" no se partan. Las de textos largos siguen ajustándose.
      const filasCeldas = [cabecera, ...cuerpo].map(celdas);
      const sinSalto = celdas(cabecera).map((_, j) => Math.max(...filasCeldas.map((f) => (f[j] ?? "").replace(/[*_\\]/g, "").length)) <= 22);
      bloques.push(
        // Tablas pequeñas (totales, SLA, plan) nunca se parten entre páginas; las largas (desglose)
        // pueden continuar en la siguiente, pero sin cortar ninguna fila.
        <div key={key} className={`my-4 overflow-x-auto print:overflow-visible ${cuerpo.length <= 8 ? "break-inside-avoid" : ""}`}>
          <table className="w-full border-collapse text-sm">
            <thead className="bg-slate-100">
              <tr>
                {celdas(cabecera).map((c, j) => (
                  <th key={j} className={`border-b-2 border-slate-300 px-3 py-2 font-semibold ${alinear[j] ?? ""} ${sinSalto[j] ? "whitespace-nowrap" : ""}`}>
                    {inline(c, `${key}h${j}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cuerpo.map((f, n) => (
                <tr key={n} className="border-b border-slate-200 break-inside-avoid">
                  {celdas(f).map((c, j) => (
                    <td key={j} className={`px-3 py-2 align-top ${alinear[j] ?? ""} ${c ? "" : "h-10"} ${sinSalto[j] ? "whitespace-nowrap" : ""}`}>
                      {inline(c, `${key}r${n}c${j}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (linea.startsWith("> ")) {
      const citas: string[] = [];
      while (i < lineas.length && lineas[i].startsWith(">")) citas.push(lineas[i++].replace(/^>\s?/, ""));
      bloques.push(
        // Recuadro destacado (total, garantía, notas): fondo tintado con el color de la marca.
        <blockquote
          key={key}
          className="my-4 rounded-r-lg border-l-4 px-4 py-3 text-slate-700 break-inside-avoid"
          style={{ borderColor: "var(--marca, #1d4ed8)", backgroundColor: "color-mix(in srgb, var(--marca, #1d4ed8) 7%, white)" }}
        >
          {citas.map((c, j) => (
            <Fragment key={j}>
              {j > 0 && <br />}
              {inline(c, `${key}q${j}`)}
            </Fragment>
          ))}
        </blockquote>,
      );
    } else if (/^(- |\d+\. )/.test(linea)) {
      const ordenada = /^\d+\. /.test(linea);
      const items: string[] = [];
      while (i < lineas.length && (ordenada ? /^\d+\. /.test(lineas[i]) : lineas[i].startsWith("- "))) {
        items.push(lineas[i++].replace(/^(- |\d+\. )/, ""));
      }
      const Lista = ordenada ? "ol" : "ul";
      bloques.push(
        <Lista key={key} className={`my-3 space-y-1 pl-6 ${ordenada ? "list-decimal" : "list-disc"}`}>
          {items.map((it, j) => {
            const tarea = it.match(/^\[( |x)\] (.*)$/);
            return tarea ? (
              <li key={j} className="-ml-6 list-none">
                <span className="mr-2 font-mono">{tarea[1] === "x" ? "☑" : "☐"}</span>
                {inline(tarea[2], `${key}l${j}`)}
              </li>
            ) : (
              <li key={j}>{inline(it, `${key}l${j}`)}</li>
            );
          })}
        </Lista>,
      );
    } else {
      const parrafo: string[] = [];
      while (i < lineas.length && lineas[i].trim() && !/^(#{1,3} |\||> |- |\d+\. |```|---+\s*$|\\pagebreak$)/.test(lineas[i])) {
        parrafo.push(lineas[i++]);
      }
      if (!parrafo.length) parrafo.push(lineas[i++]);
      bloques.push(
        <p key={key} className="my-3 leading-relaxed">
          {parrafo.map((l, j) => (
            <Fragment key={j}>
              {j > 0 && <br />}
              {inline(l, `${key}p${j}`)}
            </Fragment>
          ))}
        </p>,
      );
    }
  }
  return <div className="text-[15px] text-slate-800">{bloques}</div>;
}
