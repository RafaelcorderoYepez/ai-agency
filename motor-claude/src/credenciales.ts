// Elige con qué credencial habla el Agent SDK con Claude, según MODO_CLAUDE:
//   - desarrollo (por defecto): la sesión de Claude Code del desarrollador (login de claude.ai guardado
//     en ~/.claude). ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN se quitan del entorno del SDK para que
//     Claude Code no las prefiera, y se avisa si están definidas.
//   - produccion: ANTHROPIC_API_KEY obligatoria (sin ella el motor no arranca).
// Anthropic no permite ofrecer el login de claude.ai en productos de terceros: la sesión personal es
// solo para el desarrollo local; todo lo que atiende a otros usuarios va con clave de API.
import { execFileSync } from "node:child_process";

export type Modo = "desarrollo" | "produccion";

const VARIABLES_DE_CLAVE = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"] as const;

export function modoActual(): Modo {
  const m = (process.env.MODO_CLAUDE ?? "desarrollo").trim().toLowerCase();
  if (m !== "desarrollo" && m !== "produccion") {
    throw new Error(`MODO_CLAUDE="${m}" no es válido: usa "desarrollo" o "produccion".`);
  }
  return m;
}

/** ¿Hay una sesión de Claude Code iniciada? Lee `claude auth status` (JSON) sin mostrar datos personales. */
function sesionClaudeCode(): { ok: boolean; metodo?: string; detalle?: string } {
  try {
    const salida = execFileSync("claude", ["auth", "status"], { encoding: "utf8", timeout: 20_000, env: entornoSinClaves() });
    const estado = JSON.parse(salida) as { loggedIn?: boolean; authMethod?: string };
    return { ok: !!estado.loggedIn, metodo: estado.authMethod };
  } catch (e) {
    return { ok: false, detalle: (e as Error).message.split("\n")[0] };
  }
}

function entornoSinClaves(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const v of VARIABLES_DE_CLAVE) delete env[v];
  return env;
}

/**
 * Valida la configuración al arrancar y devuelve el entorno que se pasa al SDK en cada llamada
 * (la opción `env` del SDK reemplaza el entorno del subproceso, no lo mezcla).
 */
export function prepararCredencial(): { modo: Modo; entorno: NodeJS.ProcessEnv; descripcion: string } {
  const modo = modoActual();
  if (modo === "produccion") {
    if (!process.env.ANTHROPIC_API_KEY?.trim()) {
      throw new Error("MODO_CLAUDE=produccion exige ANTHROPIC_API_KEY (en .env.produccion o en el entorno del contenedor).");
    }
    return { modo, entorno: { ...process.env }, descripcion: "clave de API (ANTHROPIC_API_KEY)" };
  }

  const definidas = VARIABLES_DE_CLAVE.filter((v) => process.env[v]?.trim());
  if (definidas.length) {
    console.warn(
      `\n⚠️  AVISO: ${definidas.join(" y ")} está definida, pero MODO_CLAUDE=desarrollo.\n` +
        "    Se ignora y el motor usará tu sesión de Claude Code. Quítala del .env de desarrollo\n" +
        "    (va en .env.produccion) o arranca con MODO_CLAUDE=produccion si quieres usarla.\n",
    );
  }
  const sesion = sesionClaudeCode();
  if (!sesion.ok) {
    throw new Error(
      "MODO_CLAUDE=desarrollo necesita una sesión de Claude Code iniciada y no la hay" +
        (sesion.detalle ? ` (${sesion.detalle})` : "") +
        ". Ejecuta `claude` y luego /login, o `claude auth login`.",
    );
  }
  return { modo, entorno: entornoSinClaves(), descripcion: `sesión de Claude Code (${sesion.metodo ?? "desconocido"})` };
}
