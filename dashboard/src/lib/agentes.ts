// Configuración de los 5 agentes del pipeline. Compartida por cliente y servidor:
// aquí NO van URLs ni claves (los webhooks se resuelven en src/lib/servidor/n8n.ts).
import type { ColumnaOutput, Proyecto } from "./tipos";

export type NumeroAgente = 1 | 2 | 3 | 4 | 5;

export interface Agente {
  numero: NumeroAgente;
  nombre: string;
  comando: string;
  frase: string;
  columna: ColumnaOutput;
  /** Columnas que deben tener datos para poder ejecutarlo (validación final: el flujo de n8n). */
  requiere: ColumnaOutput[];
  /** Duración típica, para el mensaje de espera. */
  duracion: string;
}

export const AGENTES: Agente[] = [
  {
    numero: 1,
    nombre: "Investigador",
    comando: "/research",
    frase: "Entiende el mercado antes de gastar un peso",
    columna: "output_research",
    requiere: [],
    duracion: "~45 s",
  },
  {
    numero: 2,
    nombre: "Marketing",
    comando: "/copy",
    frase: "Escribe lo que le vas a decir al cliente",
    columna: "output_copy",
    requiere: ["output_research"],
    duracion: "~40 s",
  },
  {
    numero: 3,
    nombre: "Prospectador",
    comando: "/prospectar",
    frase: "Trae la lista de a quién decírselo",
    columna: "output_leads",
    requiere: ["output_research"],
    duracion: "~1,5 min",
  },
  {
    numero: 4,
    nombre: "Comercial",
    comando: "/propuesta",
    frase: "Arma la propuesta para el que te contestó",
    columna: "output_propuesta",
    requiere: ["output_research", "output_copy"],
    duracion: "~50 s",
  },
  {
    numero: 5,
    nombre: "Constructor",
    comando: "/construir",
    frase: "Construye lo que vendiste",
    columna: "output_construccion",
    requiere: ["output_research", "output_copy", "output_propuesta"],
    duracion: "~3 min",
  },
];

export function agentePorNumero(n: number): Agente | undefined {
  return AGENTES.find((a) => a.numero === n);
}

export function agentePorComando(comando: string): Agente | undefined {
  const c = comando.trim().toLowerCase();
  return AGENTES.find((a) => a.comando === c);
}

/** Una columna jsonb "tiene datos" si es un objeto no vacío. */
export function tieneDatos(valor: unknown): boolean {
  return !!valor && typeof valor === "object" && Object.keys(valor as object).length > 0;
}

export function faltantes(agente: Agente, proyecto: Proyecto | null): Agente[] {
  if (!proyecto) return [];
  return agente.requiere
    .filter((col) => !tieneDatos(proyecto[col]))
    .map((col) => AGENTES.find((a) => a.columna === col)!)
    .filter(Boolean);
}
