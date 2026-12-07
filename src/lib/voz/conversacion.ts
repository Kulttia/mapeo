/**
 * Lógica pura del modo conversación (manos libres). Sin navegador, para poder probarla.
 */

/** Silencio que marca el fin de lo que dice la persona antes de enviarlo a Map. */
export const SILENCIO_FIN_MS = 1400;

/** Palabras que hay que oír encima de Map para cortarlo (evita cortarlo con un ruido). */
export const PALABRAS_PARA_INTERRUMPIR = 2;

export function palabras(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * ¿Lo que oyó el micrófono es el eco de Map saliendo por los parlantes? Lo es si casi todas
 * las palabras oídas están en lo que Map está diciendo.
 */
export function esEco(oido: string, dichoPorMap: string | null) {
  if (!dichoPorMap) return false;
  const oidas = palabras(oido);
  if (!oidas.length) return true;
  const deMap = new Set(palabras(dichoPorMap));
  const coinciden = oidas.filter((p) => deMap.has(p)).length;
  return coinciden / oidas.length >= 0.8;
}

/** ¿Hay que callar a Map porque la persona empezó a hablar (y no es eco)? */
export function debeInterrumpir(oido: string, dichoPorMap: string | null) {
  return palabras(oido).length >= PALABRAS_PARA_INTERRUMPIR && !esEco(oido, dichoPorMap);
}
