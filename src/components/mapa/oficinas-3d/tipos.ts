import type { EstadoArtefacto } from "@/lib/mapa/oficinas";

export type Seleccion =
  | { tipo: "oficina"; codigo: string }
  | { tipo: "proceso"; codigo: string; area: string }
  | { tipo: "cargo"; nombre: string; area: string };

/** Colores de la escena, tomados de los tokens de marca de globals.css. */
export type Tokens = {
  primario: string;
  primarioOscuro: string;
  titulo: string;
  lavanda: string;
  baldosa: string;
  bordeBaldosa: string;
  muro: string;
  pagina: string;
  terciario: string;
  info: string;
  exito: string;
  alerta: string;
  gris: string;
  piel: string;
  sinEstado: string;
  estados: Record<EstadoArtefacto, string>;
};

/** Variable CSS de globals.css para cada color; el valor por defecto es el mismo token. */
const VARIABLES = {
  primario: ["--cf-primary", "#db0061"],
  primarioOscuro: ["--cf-primary-dark", "#8a0051"],
  titulo: ["--text-title", "#303030"],
  lavanda: ["--surface-lavender", "#f6f8ff"],
  baldosa: ["--surface-tile", "#f0f3ff"],
  bordeBaldosa: ["--cf-tertiary-300", "#daddf5"],
  muro: ["--cf-tertiary-200", "#e9ebff"],
  pagina: ["--surface-page", "#ffffff"],
  terciario: ["--cf-tertiary-700", "#5b5e72"],
  info: ["--cf-info-dark", "#004b9d"],
  exito: ["--cf-success-dark", "#5f8800"],
  alerta: ["--cf-warning-dark", "#aa8110"],
  gris: ["--cf-gray-800", "#535353"],
  piel: ["--cf-primary-100", "#f8b8d1"],
  sinEstado: ["--cf-gray-400", "#cfcfcf"],
} as const;

export function leerTokens(estilo?: CSSStyleDeclaration): Tokens {
  const valor = (nombre: string, defecto: string) => estilo?.getPropertyValue(nombre).trim() || defecto;
  const t = Object.fromEntries(Object.entries(VARIABLES).map(([k, [v, d]]) => [k, valor(v, d)])) as Omit<Tokens, "estados">;
  return {
    ...t,
    // Avance del levantamiento: tenue → magenta de marca cuando está publicado.
    estados: {
      borrador_ia: valor("--cf-warning-dark", "#aa8110"),
      en_revision: valor("--cf-info-dark", "#004b9d"),
      validado: valor("--cf-success-dark", "#5f8800"),
      publicado: valor("--cf-primary", "#db0061"),
    },
  };
}
