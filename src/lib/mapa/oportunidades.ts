/** Oportunidades por olas del mapa del área: etiquetas, depuración y agrupado (sin IA ni base). */

export const RECOMENDACIONES = { estandarizar: "Estandarizar", compartir: "Compartir", automatizar: "Automatizar" } as const;
export const IMPACTOS = { ingresos: "Ingresos", costos: "Costos", riesgo: "Riesgo" } as const;
export const OLAS = {
  "1": { titulo: "Ola 1 · Estandarizar", detalle: "Hacer igual lo que hoy se hace distinto. No pide tecnología." },
  "2": { titulo: "Ola 2 · Compartir", detalle: "Quitar duplicidades entre procesos: un solo control, un solo reporte." },
  "3": { titulo: "Ola 3 · Automatizar", detalle: "Lo que pide desarrollo o integración entre sistemas." },
} as const;

export type Ola = keyof typeof OLAS;

export type Evidencia = {
  proceso: string | null;
  sesion: number | null;
  segmento: number | null;
  documento: string | null;
  detalle: string;
};

export type Oportunidad = {
  titulo: string;
  descripcion: string;
  recomendacion: keyof typeof RECOMENDACIONES;
  impacto: keyof typeof IMPACTOS;
  ola: Ola;
  procesos: string[];
  evidencia: Evidencia[];
};

/** Una evidencia vale si cita un segmento de un proceso conocido o nombra un documento. */
function evidenciaValida(e: Evidencia, codigos: Set<string>) {
  const cita = e.proceso !== null && codigos.has(e.proceso) && e.sesion !== null && e.segmento !== null;
  const documento = Boolean(e.documento?.trim());
  return cita || documento;
}

/**
 * Deja solo lo que se puede sostener: procesos que existen y al menos una evidencia
 * (cita de un proceso conocido o documento del área). Lo demás se descarta.
 */
export function depurarOportunidades(oportunidades: Oportunidad[], codigosArea: string[]) {
  const codigos = new Set(codigosArea);
  return oportunidades.flatMap((o) => {
    const procesos = [...new Set(o.procesos)].filter((p) => codigos.has(p));
    const evidencia = o.evidencia.filter((e) => evidenciaValida(e, codigos));
    if (!procesos.length || !evidencia.length || !o.titulo.trim()) return [];
    return [{ ...o, procesos, evidencia }];
  });
}

/** Agrupa por ola en orden 1, 2, 3 (siempre trae las tres, aunque estén vacías). */
export function agruparPorOla(oportunidades: Oportunidad[]) {
  return (Object.keys(OLAS) as Ola[]).map((ola) => ({ ola, ...OLAS[ola], oportunidades: oportunidades.filter((o) => o.ola === ola) }));
}

/** "P-FIN-01 · S2-45" o "Manual de pagos"; para mostrar de dónde sale la oportunidad. */
export function fuente(e: Evidencia) {
  if (e.proceso && e.sesion !== null && e.segmento !== null) return `${e.proceso} · S${e.sesion}-${e.segmento}`;
  return e.documento ?? "";
}
