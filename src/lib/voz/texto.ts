/** Reglas puras de la voz de Map (sin red), para poder probarlas solas. */

/** Máximo de caracteres por petición de voz: cuida el costo y el abuso de la clave. */
export const MAX_CARACTERES_VOZ = 1500;

/** Kore, voz de Gemini (Chirp 3 HD) en español latino: cálida y natural para conversar. */
export const VOZ_POR_DEFECTO = "es-US-Chirp3-HD-Kore";

/** Las voces Chirp 3 HD no aceptan ajustes de velocidad ni tono. */
export function esChirp3(nombre: string) {
  return nombre.includes("-Chirp3-HD-");
}

/** Nombre de voz de Google válido: idioma-región-familia-variante (p. ej. es-US-Neural2-A o es-US-Chirp3-HD-Aoede). */
export function vozValida(nombre: string) {
  return /^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9-]+$/.test(nombre);
}

/** Código de idioma de una voz: "es-US-Neural2-A" → "es-US". */
export function idiomaDeVoz(nombre: string) {
  return nombre.split("-").slice(0, 2).join("-");
}

/**
 * Deja el texto listo para leerlo en voz alta: sin viñetas, asteriscos ni símbolos de
 * formato, con cada línea como una frase.
 */
export function textoParaLeer(texto: string) {
  return texto
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, "").replace(/[*_#`>]/g, "").trim())
    .filter(Boolean)
    .map((l) => (/[.!?¿¡:;…]$/.test(l) ? l : `${l}.`))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
