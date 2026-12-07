/**
 * Lectura por cargo: fuera de la revisión del analista, lo que se muestra o exporta
 * no nombra personas. Los nombres se cambian por su cargo (o "una persona del área")
 * y los cargos de una sola persona se cambian por "un cargo del área" en los textos
 * de hallazgos, para que no se pueda saber quién dijo qué. Puro: sin base de datos.
 */

export const PERSONA_GENERICA = "una persona del área";
export const CARGO_GENERICO = "un cargo del área";

export type ContextoPrivacidad = {
  /** Personas del área con su cargo si se conoce. */
  personas: { nombre: string; cargo: string | null }[];
  /** Cargos que tienen exactamente una persona registrada. */
  cargosUnipersonales: string[];
};

/** Minúsculas y sin tildes, conservando la longitud carácter a carácter. */
function plano(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function escapar(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Expresión que encuentra el término como palabra completa, sin importar mayúsculas ni tildes. */
function patron(termino: string) {
  const partes = plano(termino).trim().split(/\s+/).map(escapar);
  return new RegExp(`(?<![\\p{L}\\p{N}])${partes.join("\\s+")}(?![\\p{L}\\p{N}])`, "gu");
}

type Reemplazo = { re: RegExp; por: string };

/**
 * Prepara los reemplazos una vez. Nombres completos primero y, para los de dos o más
 * palabras, también el nombre de pila con el apellido y el nombre solo si es único en el área.
 */
export function prepararFiltro(ctx: ContextoPrivacidad) {
  const unipersonales = new Set(ctx.cargosUnipersonales.map(plano));
  const cargoVisible = (cargo: string | null) => (!cargo ? PERSONA_GENERICA : unipersonales.has(plano(cargo)) ? CARGO_GENERICO : cargo);

  const nombres: { termino: string; por: string }[] = [];
  const pilas = new Map<string, number>();
  for (const p of ctx.personas) {
    const pila = plano(p.nombre).trim().split(/\s+/)[0];
    if (pila && pila.length > 2) pilas.set(pila, (pilas.get(pila) ?? 0) + 1);
  }
  for (const p of ctx.personas) {
    const nombre = p.nombre.trim();
    if (nombre.length < 3) continue;
    const por = cargoVisible(p.cargo);
    nombres.push({ termino: nombre, por });
    const palabras = nombre.split(/\s+/);
    if (palabras.length >= 2) {
      const pila = plano(palabras[0]);
      if (pila.length > 2 && pilas.get(pila) === 1) nombres.push({ termino: palabras[0], por });
    }
  }
  // Primero los términos más largos, para no partir "Luz Marina Ospina" en pedazos.
  const reemplazos: Reemplazo[] = [
    ...nombres.sort((a, b) => b.termino.length - a.termino.length).map((n) => ({ re: patron(n.termino), por: n.por })),
    ...ctx.cargosUnipersonales.map((c) => ({ re: patron(c), por: CARGO_GENERICO })),
  ];
  return reemplazos;
}

/** Aplica los reemplazos sobre el texto original (las coincidencias se buscan sin tildes). */
export function filtrarTexto(texto: string, reemplazos: Reemplazo[]) {
  // NFC: así "plano" conserva la posición de cada carácter (las tildes van compuestas).
  let resultado = texto.normalize("NFC");
  for (const { re, por } of reemplazos) {
    const base = plano(resultado);
    const tramos: [number, number][] = [];
    for (const m of base.matchAll(re)) tramos.push([m.index!, m.index! + m[0].length]);
    for (const [ini, fin] of tramos.reverse()) resultado = resultado.slice(0, ini) + por + resultado.slice(fin);
  }
  return resultado;
}

/** Atajo: filtra un texto con un contexto (prepara los reemplazos cada vez). */
export function porCargo(texto: string, ctx: ContextoPrivacidad) {
  return filtrarTexto(texto, prepararFiltro(ctx));
}
