/**
 * Cálculos del panel administrativo: tiempo de levantamiento, cumplimiento y calendario.
 * Funciones puras (sin base de datos) para poder probarlas.
 */

const ZONA = "America/Bogota";

/** Un silencio más largo que esto entre dos mensajes es una pausa, no tiempo de entrevista. */
export const PAUSA_MAXIMA_MS = 20 * 60_000;

/** Minutos efectivos de una conversación: suma los tramos entre mensajes sin contar las pausas largas. */
export function minutosDeConversacion(fechas: string[]): number {
  const t = fechas.map((f) => new Date(f).getTime()).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  let ms = 0;
  for (let i = 1; i < t.length; i++) {
    const tramo = t[i] - t[i - 1];
    if (tramo <= PAUSA_MAXIMA_MS) ms += tramo;
  }
  return Math.round(ms / 60_000);
}

/** Porcentaje entero (0 cuando no hay base). */
export function porcentaje(parte: number, total: number): number {
  return total > 0 ? Math.round((parte / total) * 100) : 0;
}

/** Horas con un decimal, a partir de minutos. */
export function horas(minutos: number): number {
  return Math.round((minutos / 60) * 10) / 10;
}

/** Duración legible: minutos si es menos de una hora, horas con un decimal si no. */
export function duracion(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  return `${horas(minutos).toLocaleString("es-CO")} h`;
}

/** Día calendario en Colombia ("AAAA-MM-DD") de una fecha. */
export function diaBogota(d: Date): string {
  return d.toLocaleDateString("en-CA", { timeZone: ZONA });
}

/** Mes pedido en la URL ("AAAA-MM") o el mes actual en Colombia. */
export function mesValido(valor: string | undefined, hoy = new Date()): { anio: number; mes: number } {
  const m = /^(\d{4})-(\d{2})$/.exec(valor ?? "");
  if (m) {
    const anio = Number(m[1]);
    const mes = Number(m[2]);
    if (anio >= 2000 && anio <= 2100 && mes >= 1 && mes <= 12) return { anio, mes };
  }
  const [a, mm] = diaBogota(hoy).split("-").map(Number);
  return { anio: a, mes: mm };
}

/** "AAAA-MM" del mes desplazado `delta` meses. */
export function otroMes(anio: number, mes: number, delta: number): string {
  const total = anio * 12 + (mes - 1) + delta;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Todos los días ("AAAA-MM-DD") del mes. */
export function diasDelMes(anio: number, mes: number): string[] {
  return semanasDelMes(anio, mes).flat().filter((d): d is string => !!d);
}

/** Minutos de conversación por día de Colombia (cada día se cuenta por separado). */
export function minutosPorDia(fechas: string[]): Map<string, number> {
  const grupos = new Map<string, string[]>();
  for (const f of fechas) {
    const d = new Date(f);
    if (!Number.isFinite(d.getTime())) continue;
    const dia = diaBogota(d);
    grupos.set(dia, [...(grupos.get(dia) ?? []), f]);
  }
  return new Map([...grupos].map(([dia, fs]) => [dia, minutosDeConversacion(fs)]));
}

export type PuntoDia = { dia: string; minutos: number; sesiones: number; entrevistas: number };

/** Inicio y fin (exclusivo) del mes en hora de Colombia (UTC-5, sin horario de verano). */
export function rangoDelMes(anio: number, mes: number): { desde: Date; hasta: Date } {
  const desde = new Date(Date.UTC(anio, mes - 1, 1, 5));
  const hasta = new Date(Date.UTC(anio, mes, 1, 5));
  return { desde, hasta };
}

/** Semanas del mes (lunes a domingo) con el día "AAAA-MM-DD" o null para los huecos. */
export function semanasDelMes(anio: number, mes: number): (string | null)[][] {
  const dias = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const primero = (new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay() + 6) % 7; // lunes = 0
  const celdas: (string | null)[] = Array(primero).fill(null);
  for (let d = 1; d <= dias; d++) celdas.push(`${anio}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  while (celdas.length % 7) celdas.push(null);
  const semanas: (string | null)[][] = [];
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7));
  return semanas;
}

/**
 * Tipos de evento del calendario. El orden es fijo y los colores salen de una paleta validada
 * para daltonismo (magenta Comfama primero); siempre van con ícono y etiqueta, nunca solos.
 */
export const TIPOS_EVENTO = {
  sesion: { etiqueta: "Sesión de levantamiento", icono: "microphone", color: "#db0061" },
  entrevista: { etiqueta: "Entrevista completada", icono: "comments", color: "#257de0" },
  convocatoria: { etiqueta: "Entrevista convocada", icono: "paper-plane", color: "#00b894" },
  retomar: { etiqueta: "Retoma entrevista en pausa", icono: "pause-circle", color: "#f2a600" },
  reunion: { etiqueta: "Reunión de Meet", icono: "video", color: "#6a4ce2" },
} as const;

export type TipoEvento = keyof typeof TIPOS_EVENTO;

export type EventoCalendario = {
  tipo: TipoEvento;
  en: Date;
  titulo: string;
  area: string;
  enlace?: string;
};

/** Eventos agrupados por día de Colombia, en orden de hora. */
export function agruparPorDia(eventos: EventoCalendario[]): Map<string, EventoCalendario[]> {
  const mapa = new Map<string, EventoCalendario[]>();
  for (const e of [...eventos].sort((a, b) => a.en.getTime() - b.en.getTime())) {
    const dia = diaBogota(e.en);
    mapa.set(dia, [...(mapa.get(dia) ?? []), e]);
  }
  return mapa;
}

/** Estados de proceso que cuentan como levantamiento cumplido. */
export const LEVANTADO = new Set(["validado", "publicado"]);
