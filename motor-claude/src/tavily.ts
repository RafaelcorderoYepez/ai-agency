// Herramienta de búsqueda web del Agente 1 (Investigador), como servidor MCP en proceso del Agent SDK.
// Replica el nodo "Tavily Search" que tenía el flujo de n8n (misma descripción y parámetros).
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

export const SERVIDOR_TAVILY = "tavily";
export const HERRAMIENTA_TAVILY = `mcp__${SERVIDOR_TAVILY}__buscar_web`;

export function servidorTavily() {
  const buscar = tool(
    "buscar_web",
    "Búsqueda web en tiempo real con Tavily. Úsala para encontrar competidores reales, precios actuales y quejas de clientes en reseñas o foros. Entrada: una consulta de búsqueda concreta.",
    { query: z.string().describe("Consulta de búsqueda web concreta") },
    async ({ query }) => {
      const clave = process.env.TAVILY_API_KEY?.trim();
      if (!clave) return { content: [{ type: "text", text: "Error: falta TAVILY_API_KEY en el motor." }], isError: true };
      const r = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${clave}` },
        body: JSON.stringify({ query, search_depth: "advanced", max_results: 5 }),
        signal: AbortSignal.timeout(60_000),
      });
      const texto = await r.text();
      if (!r.ok) return { content: [{ type: "text", text: `Error de Tavily (${r.status}): ${texto.slice(0, 300)}` }], isError: true };
      return { content: [{ type: "text", text: texto }] };
    },
    { annotations: { readOnlyHint: true, openWorldHint: true } },
  );
  return createSdkMcpServer({ name: SERVIDOR_TAVILY, version: "1.0.0", tools: [buscar] });
}
