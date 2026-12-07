/**
 * Vista 3D del mapa: cada área es una oficina con sus procesos (escritorios), sus cargos
 * (gente sin nombre, solo cuántas personas hay por cargo) y las relaciones entre procesos.
 * Puro: arma los datos y la distribución en el plano; la base de datos va en oficinas-servicio.
 */

export type EstadoArtefacto = "borrador_ia" | "en_revision" | "validado" | "publicado";

export const ETIQUETA_ESTADO: Record<EstadoArtefacto, string> = {
  borrador_ia: "Borrador IA",
  en_revision: "En revisión",
  validado: "Validado",
  publicado: "Publicado",
};

export type ProcesoOficina = {
  codigo: string;
  nombre: string;
  levantamiento: EstadoArtefacto | null;
  modelo: EstadoArtefacto | null;
  actividades: number;
  /** Entrevistas de Map completadas para este proceso. */
  entrevistas: number;
};

/** Un cargo del área y cuántas personas tiene. Nunca nombres. */
export type CargoOficina = { nombre: string; personas: number };

export type RelacionOficina = { origen: string; destino: string; objeto: string; certeza: "confirmado" | "inferido" };

export type Oficina = {
  codigo: string;
  nombre: string;
  procesos: ProcesoOficina[];
  cargos: CargoOficina[];
  relaciones: RelacionOficina[];
  entrevistas: { completadas: number; total: number };
  mapaVersion: number | null;
};

export const SIN_CARGO_PERSONAS = "Sin cargo asignado";

/** Personas agrupadas por cargo (con el nombre del cargo, no de la persona), de más a menos. */
export function contarPorCargo(
  cargos: { id: string; nombre: string }[],
  personas: { cargoId: string | null }[],
): CargoOficina[] {
  const nombre = new Map(cargos.map((c) => [c.id, c.nombre]));
  const conteo = new Map<string, number>(cargos.map((c) => [c.nombre, 0]));
  for (const p of personas) {
    const clave = (p.cargoId && nombre.get(p.cargoId)) || SIN_CARGO_PERSONAS;
    conteo.set(clave, (conteo.get(clave) ?? 0) + 1);
  }
  return [...conteo.entries()]
    .map(([n, personas]) => ({ nombre: n, personas }))
    .sort((a, b) => b.personas - a.personas || a.nombre.localeCompare(b.nombre, "es"));
}

/** Relaciones solo entre procesos de la oficina, sin repetir el mismo par y sentido. */
export function depurarRelaciones(relaciones: RelacionOficina[], codigos: string[]): RelacionOficina[] {
  const validos = new Set(codigos);
  const vistos = new Set<string>();
  return relaciones.filter((r) => {
    const clave = `${r.origen}→${r.destino}`;
    if (!validos.has(r.origen) || !validos.has(r.destino) || r.origen === r.destino || vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

/** Posiciones [x, z] de n elementos en una rejilla casi cuadrada centrada en el origen. */
export function rejilla(n: number, separacion: number, columnasMax = Infinity): [number, number][] {
  if (n <= 0) return [];
  const columnas = Math.max(1, Math.min(columnasMax, Math.ceil(Math.sqrt(n))));
  const filas = Math.ceil(n / columnas);
  return Array.from({ length: n }, (_, i) => {
    const c = i % columnas;
    const f = Math.floor(i / columnas);
    // La última fila, si queda incompleta, también se centra.
    const enFila = f === filas - 1 ? n - f * columnas : columnas;
    return [(c - (enFila - 1) / 2) * separacion, (f - (filas - 1) / 2) * separacion];
  });
}

export const ESCRITORIO = 2.4;
export const MARGEN = 1.6;
/** Fondo de la franja donde se sienta la gente, al frente de la oficina. */
export const FRANJA_GENTE = 2.2;

/** Medidas de una oficina: ancho (x) y fondo (z) según cuántos procesos tiene. */
export function medidasOficina(procesos: number): { ancho: number; fondo: number } {
  const columnas = Math.max(1, Math.ceil(Math.sqrt(procesos)));
  const filas = Math.max(1, Math.ceil(procesos / columnas));
  return {
    ancho: Math.max(6, columnas * ESCRITORIO + 2 * MARGEN),
    fondo: Math.max(5, filas * ESCRITORIO + 2 * MARGEN) + FRANJA_GENTE,
  };
}

/** Altura del escritorio: crece con las actividades levantadas, con tope para que no tape nada. */
export function alturaProceso(actividades: number) {
  return 0.35 + Math.min(actividades, 30) * 0.05;
}

/** Hasta cuántas figuras se dibujan por cargo; el número real va en la etiqueta. */
export const FIGURAS_MAX = 6;
