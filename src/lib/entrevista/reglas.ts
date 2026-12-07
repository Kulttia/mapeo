import { randomBytes } from "node:crypto";
import type { MensajeEntrevista } from "@/db/schema";

/** Reglas puras de la entrevista (sin base de datos), para poder probarlas solas. */

export const LIMITES = {
  /** Caracteres por mensaje de la persona. */
  caracteres: 2000,
  /** Mensajes por entrevista (cuida el costo de IA). */
  mensajes: 240,
  /** Tokens de IA por entrevista (entrada + salida); una entrevista larga ronda 1,5 millones. */
  tokens: 3_000_000,
  /** Días que el enlace sigue sirviendo desde que se creó la entrevista. */
  diasVigencia: 45,
} as const;

/** Error con un mensaje pensado para mostrarle a la persona entrevistada. */
export class ErrorVisible extends Error {}

/** Token del enlace público: 24 bytes aleatorios, seguro para URL. */
export function crearToken() {
  return randomBytes(24).toString("base64url");
}

export function tokenValido(token: string) {
  return /^[A-Za-z0-9_-]{32}$/.test(token);
}

export type Pantalla = "vencida" | "completada" | "bienvenida" | "conversacion" | "confirmar" | "pausada";

/** Qué ve la persona al abrir el enlace. Si ya había conversación, la retoma donde iba. */
export function pantallaEntrevista(e: {
  estado: "convocada" | "en_curso" | "completada" | "vencida";
  consentido: boolean;
  mensajes: MensajeEntrevista[];
  creadoEn?: Date;
  ahora?: number;
}): Pantalla {
  if (e.estado === "completada") return "completada";
  if (e.estado === "vencida") return "vencida";
  const limite = e.creadoEn ? e.creadoEn.getTime() + LIMITES.diasVigencia * 86_400_000 : Infinity;
  if ((e.ahora ?? Date.now()) > limite) return "vencida";
  if (!e.consentido) return "bienvenida";
  const ultimo = e.mensajes.at(-1);
  if (ultimo?.pausa) return "pausada";
  return ultimo?.cierre ? "confirmar" : "conversacion";
}

/** Revisa lo que escribe la persona antes de guardarlo. Devuelve el texto limpio o un error. */
export function revisarRespuesta(texto: unknown, totalMensajes: number): { texto: string } | { error: string } {
  const limpio = typeof texto === "string" ? texto.trim() : "";
  if (!limpio) return { error: "Escribe tu respuesta." };
  if (limpio.length > LIMITES.caracteres) {
    return { error: `Tu respuesta es muy larga (máximo ${LIMITES.caracteres} caracteres). Puedes partirla en dos.` };
  }
  if (totalMensajes >= LIMITES.mensajes) {
    return { error: "La entrevista llegó a su límite de mensajes. Pide a Map que cierre con el resumen." };
  }
  return { texto: limpio };
}

/** Saludo de Map: fijo, sin IA, para que la persona sepa qué sigue antes de gastar un solo token. */
export function primerMensaje(guion: { proposito: string; preguntas: { pregunta: string }[] }) {
  const primera = guion.preguntas[0]?.pregunta ?? "Para empezar, cuéntame qué haces en un día normal de trabajo.";
  return `Hola, soy Map. ${guion.proposito} No hay respuestas buenas ni malas. ${primera}`;
}

export type SegmentoArmado = { orden: number; inicio: number; fin: number; hablante: string; texto: string };

/**
 * Convierte la conversación en segmentos de transcripción. El hablante es el cargo, nunca
 * el nombre de la persona: así lo que se publique fuera de la revisión se lee por cargo.
 */
export function armarSegmentos(mensajes: MensajeEntrevista[], cargo: string): SegmentoArmado[] {
  if (!mensajes.length) return [];
  const base = new Date(mensajes[0].en).getTime();
  const segundos = (m: MensajeEntrevista) => Math.max(0, Math.round((new Date(m.en).getTime() - base) / 1000));
  return mensajes.map((m, i) => {
    const inicio = segundos(m);
    const siguiente = mensajes[i + 1];
    return {
      orden: i + 1,
      inicio,
      fin: siguiente ? Math.max(inicio, segundos(siguiente)) : inicio,
      hablante: m.rol === "map" ? "Map" : cargo,
      texto: m.texto,
    };
  });
}

/**
 * Deja solo la parte de pregunta de un turno de Map (desde la primera frase con «¿»),
 * para repetirla al retomar sin volver a decir el saludo o el comentario previo.
 */
export function soloLaPregunta(texto: string): string {
  const i = texto.indexOf("¿");
  if (i <= 0) return texto.trim();
  const antes = texto.slice(0, i);
  const corte = Math.max(antes.lastIndexOf(". "), antes.lastIndexOf("! "), antes.lastIndexOf(": "));
  return (corte >= 0 ? texto.slice(corte + 2) : texto).trim();
}
