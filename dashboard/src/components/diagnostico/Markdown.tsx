// Renderizador mínimo del Markdown que genera lib/diagnostico/documentos.ts.
// Produce elementos React (nunca HTML crudo): los documentos contienen texto escrito por
// visitantes del survey público, así que no hay forma de inyectar HTML o scripts.
// Se pinta siempre sobre hoja blanca (igual que el PDF): por eso no usa variantes de modo oscuro.
// Estilo de la marca Eje Operativo (marca/DESIGN-eje-operativo-light.md): Plus Jakarta Sans en títulos,
// Inter en el cuerpo y los colores del documento en las CSS vars --marca y --acento (ver estiloMarca).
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
    else if (m[2]) nodos.push(<code key={k} className="rounded bg-eje-linea px-1 py-0.5 font-mono text-[0.85em]">{m[2]}</code>);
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
      bloques.push(<div key={key} className="my-6 border-t border-dashed border-eje-borde break-before-page print:my-0 print:border-0" />);
      i++;
    } else if (linea.startsWith("```")) {
      const codigo: string[] = [];
      i++;
      while (i < lineas.length && !lineas[i].startsWith("```")) codigo.push(lineas[i++]);
      i++;
      bloques.push(
        <pre key={key} className="my-4 overflow-x-auto rounded-lg border border-eje-borde bg-eje-hielo p-4 font-mono text-xs leading-relaxed">
          {codigo.join("\n")}
        </pre>,
      );
    } else if (/^#{1,3} /.test(linea)) {
      const nivel = linea.match(/^#+/)![0].length;
      const contenido = inline(linea.replace(/^#+ /, ""), key);
      bloques.push(
        nivel === 1 ? (
          <h1 key={key} className="mt-2 mb-4 font-doc-titulo text-3xl font-extrabold tracking-tight text-(--marca)">{contenido}</h1>
        ) : nivel === 2 ? (
          // Barra del color de acento y línea fina debajo: separa bien las secciones.
          <h2
            key={key}
            className="mt-10 mb-4 border-b border-l-4 border-b-eje-borde border-l-(--acento) py-1.5 pl-3 font-doc-titulo text-xl font-bold tracking-tight text-(--marca) break-after-avoid"
          >
            {contenido}
          </h2>
        ) : (
          <h3 key={key} className="mt-5 mb-2 font-doc-titulo text-base font-bold text-eje-tinta break-after-avoid">{contenido}</h3>
        ),
      );
      i++;
    } else if (/^---+\s*$/.test(linea)) {
      bloques.push(<hr key={key} className="my-6 border-eje-borde" />);
      i++;
    } else if (linea.startsWith("|")) {
      const filas: string[] = [];
      while (i < lineas.length && lineas[i].startsWith("|")) filas.push(lineas[i++]);
      const [cabecera, separador, ...cuerpo] = filas;
      const alinear = celdas(separador ?? "").map((s) => (s.endsWith(":") ? "text-right tabular-nums" : "text-left"));
      // Columnas de textos cortos (fases, fechas, montos): sin saltos de línea, para que
      // "Semanas 3 a 4" o "1.500.000" no se partan. Las de textos largos siguen ajustándose.
      const filasCeldas = [cabecera, ...cuerpo].map(celdas);
      const sinSalto = celdas(cabecera).map((_, j) => Math.max(...filasCeldas.map((f) => (f[j] ?? "").replace(/[*_\\]/g, "").length)) <= 22);
      // Tabla sin cabecera ("| | |"): el resumen de la inversión. Va a la derecha, sin encabezado,
      // y su última fila (el total) en un recuadro del color principal.
      const esResumen = celdas(cabecera).every((c) => !c);
      // Fila de bloque del desglose: "| **Bloque** | | |" (primera celda en negrita y el resto vacías).
      const esBloque = (f: string[]) => f.length > 1 && /^\*\*.+\*\*$/.test(f[0]) && f.slice(1).every((c) => !c);
      // Subtotal de bloque: "| _Subtotal …_ | | _monto_ |" (primera celda en cursiva).
      const esSubtotal = (f: string[]) => /^_.+_$/.test(f[0] ?? "");
      bloques.push(
        // Tablas pequeñas (totales, SLA, plan) nunca se parten entre páginas; las largas (desglose)
        // pueden continuar en la siguiente, pero sin cortar ninguna fila.
        <div key={key} className={`my-4 overflow-x-auto print:overflow-visible ${cuerpo.length <= 8 ? "break-inside-avoid" : ""} ${esResumen ? "ml-auto max-w-md" : ""}`}>
          <table className="w-full border-collapse text-sm">
            {!esResumen && (
              <thead className="bg-eje-hielo">
                <tr>
                  {celdas(cabecera).map((c, j) => (
                    <th
                      key={j}
                      className={`border-b border-eje-borde px-3 py-2 text-xs font-semibold tracking-wide text-eje-gris uppercase ${alinear[j] ?? ""} ${sinSalto[j] ? "whitespace-nowrap" : ""}`}
                    >
                      {inline(c, `${key}h${j}`)}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {cuerpo.map((f, n) => {
                const fila = celdas(f);
                const total = esResumen && n === cuerpo.length - 1;
                return (
                  <tr
                    key={n}
                    className={`break-inside-avoid ${total ? "bg-(--marca) text-base font-semibold text-white" : "border-b border-eje-linea"} ${esBloque(fila) ? "bg-eje-hielo text-(--marca)" : ""} ${esSubtotal(fila) ? "text-eje-gris" : ""}`}
                  >
                    {fila.map((c, j) => (
                      <td key={j} className={`px-3 py-2 align-top ${total ? "py-3" : ""} ${alinear[j] ?? ""} ${c ? "" : "h-10"} ${sinSalto[j] ? "whitespace-nowrap" : ""}`}>
                        {inline(c, `${key}r${n}c${j}`)}
                      </td>
                    ))}
                  </tr>
                );
              })}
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
          className="my-4 rounded-r-lg border-l-4 border-(--acento) px-4 py-3 text-eje-tinta break-inside-avoid"
          style={{ backgroundColor: "color-mix(in srgb, var(--acento) 7%, white)" }}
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
        <Lista key={key} className={`my-3 space-y-1 pl-6 marker:text-(--acento) ${ordenada ? "list-decimal" : "list-disc"}`}>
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
  return <div className="font-doc text-[15px] text-eje-tinta">{bloques}</div>;
}
