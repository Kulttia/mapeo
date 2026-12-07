import type { ContenidoFicha, EstadoRevision } from "../ia/esquemas";
import { TIPOS_HALLAZGO } from "../ia/esquemas";
import { fuente, IMPACTOS, RECOMENDACIONES, type Oportunidad } from "../mapa/oportunidades";
import { filtrarTexto, prepararFiltro, type ContextoPrivacidad } from "../privacidad/por-cargo";

/**
 * Tablas del área para exportar (Excel y CSV). Puras: reciben los datos ya cargados.
 * Se lee por cargo: ninguna tabla trae nombres de personas (el campo "responsable"
 * de la ficha puede traer un nombre, así que no se exporta).
 */

export type Celda = string | number;
export type Tabla = { nombre: string; columnas: string[]; filas: Celda[][] };

export type DatosExportacion = {
  area: { codigo: string; nombre: string };
  procesos: {
    codigo: string;
    nombre: string;
    macroproceso: string | null;
    dueno: string | null;
    estadoLevantamiento: string | null;
    sesiones: number;
    ficha: ContenidoFicha | null;
  }[];
  cargos: { nombre: string; descripcion: string | null }[];
  oportunidades: Oportunidad[];
  /** Personas y cargos de una sola persona del área, para leer por cargo. */
  privacidad?: ContextoPrivacidad;
};

const ESTADO_LEVANTAMIENTO: Record<string, string> = {
  borrador_ia: "Borrador IA",
  en_revision: "En revisión",
  validado: "Validado",
  publicado: "Publicado",
};
const REVISION: Record<EstadoRevision, string> = { aceptado: "Aceptada", rechazado: "Rechazada", editado: "Editada" };
const CERTEZA: Record<string, string> = { confirmado: "Confirmado", inferido: "Inferido", pendiente: "Pendiente" };
const OLA: Record<string, string> = { "1": "1 · Estandarizar", "2": "2 · Compartir", "3": "3 · Automatizar" };

const t = (v: string | null | undefined) => v?.trim() ?? "";

/** Agrega un conteo por clave, recordando en qué procesos aparece. */
function contar(mapa: Map<string, { actividades: number; procesos: Set<string> }>, clave: string, proceso: string) {
  const e = mapa.get(clave) ?? { actividades: 0, procesos: new Set<string>() };
  e.actividades++;
  e.procesos.add(proceso);
  mapa.set(clave, e);
}

export function armarTablas(d: DatosExportacion): Tabla[] {
  const procesos: Tabla = {
    nombre: "Procesos",
    // Sin "dueño": la ficha puede traer el nombre de una persona (la lectura es por cargo).
    columnas: ["Código", "Proceso", "Macroproceso", "Estado del levantamiento", "Sesiones", "Actividades"],
    filas: d.procesos.map((p) => [
      p.codigo,
      p.nombre,
      t(p.macroproceso),
      p.estadoLevantamiento ? ESTADO_LEVANTAMIENTO[p.estadoLevantamiento] ?? p.estadoLevantamiento : "Sin levantamiento",
      p.sesiones,
      p.ficha?.levantamiento.actividades.length ?? 0,
    ]),
  };

  const actividades: Tabla = {
    nombre: "Actividades",
    columnas: [
      "Proceso",
      "Secuencia",
      "Actividad",
      "Cargo",
      "Sistema o archivo",
      "Documento",
      "Norma",
      "Transacción",
      "Insumo",
      "Salida",
      "Certeza",
      "Revisión",
    ],
    filas: d.procesos.flatMap((p) =>
      (p.ficha?.levantamiento.actividades ?? []).map((a, i) => [
        p.codigo,
        a.secuencia,
        a.nombre,
        t(a.cargo),
        t(a.sistema),
        t(a.documento),
        t(a.norma),
        t(a.transaccion),
        t(a.insumo),
        t(a.salida),
        CERTEZA[a.certeza] ?? a.certeza,
        p.ficha?.revision[`actividades.${i}`] ? REVISION[p.ficha.revision[`actividades.${i}`]] : "Sin revisar",
      ]),
    ),
  };

  const porCargo = new Map<string, { actividades: number; procesos: Set<string> }>();
  const porSistema = new Map<string, { actividades: number; procesos: Set<string> }>();
  for (const p of d.procesos) {
    for (const a of p.ficha?.levantamiento.actividades ?? []) {
      if (t(a.cargo)) contar(porCargo, t(a.cargo), p.codigo);
      if (t(a.sistema)) contar(porSistema, t(a.sistema), p.codigo);
    }
  }
  const nombresCargo = [...new Set([...d.cargos.map((c) => c.nombre), ...porCargo.keys()])].sort((a, b) => a.localeCompare(b, "es"));
  const descripcion = new Map(d.cargos.map((c) => [c.nombre, t(c.descripcion)]));

  const cargos: Tabla = {
    nombre: "Cargos",
    columnas: ["Cargo", "Descripción", "Procesos", "Actividades"],
    filas: nombresCargo.map((c) => [c, descripcion.get(c) ?? "", [...(porCargo.get(c)?.procesos ?? [])].join(", "), porCargo.get(c)?.actividades ?? 0]),
  };

  const sistemas: Tabla = {
    nombre: "Sistemas",
    columnas: ["Sistema o archivo", "Procesos", "Actividades"],
    filas: [...porSistema.entries()]
      .sort(([a], [b]) => a.localeCompare(b, "es"))
      .map(([s, e]) => [s, [...e.procesos].join(", "), e.actividades]),
  };

  const hallazgos: Tabla = {
    nombre: "Hallazgos",
    columnas: ["Proceso", "Tipo", "Hallazgo", "Estado"],
    filas: d.procesos.flatMap((p) =>
      (p.ficha?.levantamiento.hallazgos ?? []).map((h) => [
        p.codigo,
        TIPOS_HALLAZGO[h.tipo] ?? h.tipo,
        h.texto,
        h.estado === "abierto" ? "Abierto" : "Resuelto",
      ]),
    ),
  };

  const oportunidades: Tabla = {
    nombre: "Oportunidades",
    columnas: ["Ola", "Recomendación", "Impacto", "Oportunidad", "Descripción", "Procesos", "Evidencia"],
    filas: d.oportunidades.map((o) => [
      OLA[o.ola] ?? o.ola,
      RECOMENDACIONES[o.recomendacion],
      IMPACTOS[o.impacto],
      o.titulo,
      o.descripcion,
      o.procesos.join(", "),
      o.evidencia.map((e) => `${fuente(e)}: ${e.detalle}`).join("\n"),
    ]),
  };

  const tablas = [procesos, actividades, cargos, sistemas, hallazgos, oportunidades];
  return d.privacidad ? leerPorCargo(tablas, d.privacidad) : tablas;
}

/**
 * Sin nombres de personas en ninguna celda. En hallazgos y oportunidades, además, los
 * cargos de una sola persona se cambian por "un cargo del área" para no atribuir lo dicho.
 */
function leerPorCargo(tablas: Tabla[], ctx: ContextoPrivacidad): Tabla[] {
  const nombres = prepararFiltro({ ...ctx, cargosUnipersonales: [] });
  const completo = prepararFiltro(ctx);
  const sinAtribuir: Record<string, number[]> = { Hallazgos: [2], Oportunidades: [3, 4, 6] };
  return tablas.map((t) => ({
    ...t,
    filas: t.filas.map((f) =>
      f.map((c, i) => {
        if (typeof c !== "string") return c;
        return filtrarTexto(c, sinAtribuir[t.nombre]?.includes(i) ? completo : nombres);
      }),
    ),
  }));
}
