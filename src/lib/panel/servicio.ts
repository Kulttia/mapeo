import { and, eq, gte, isNotNull, lt, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { area, cargo, entrevista, envio, persona, proceso, sesion, transcripcion } from "@/db/schema";
import type { Tabla } from "@/lib/exportar/tablas";
import { diaBogota, diasDelMes, type EventoCalendario, LEVANTADO, minutosPorDia, type PuntoDia, porcentaje, rangoDelMes } from "./metricas";

const ESTADO_ENTREVISTA: Record<string, string> = {
  convocada: "convocada",
  en_curso: "en curso",
  completada: "completada",
  vencida: "vencida",
};

const ORIGEN_SESION: Record<string, string> = { carga: "transcripción cargada", teams: "reunión de Teams", entrevista: "entrevista con Map" };

export type FilaArea = {
  codigo: string;
  nombre: string;
  procesos: number;
  levantados: number;
  enCurso: number;
  convocadas: number;
  completadas: number;
  minutos: number;
  cumplimientoProcesos: number;
  cumplimientoEntrevistas: number;
};

/**
 * Datos del panel administrativo para un mes (hora de Colombia) y, si se pide, un área.
 * El cumplimiento de procesos es acumulado (estado actual); lo demás es del mes.
 */
export async function cargarPanel(filtro: { anio: number; mes: number; area?: string }) {
  const { desde, hasta } = rangoDelMes(filtro.anio, filtro.mes);

  const [areas, procesos, sesiones, entrevistas, reuniones] = await Promise.all([
    db.select({ id: area.id, codigo: area.codigo, nombre: area.nombre }).from(area).orderBy(area.nombre),
    db
      .select({ id: proceso.id, areaId: proceso.areaId, codigo: proceso.codigo, nombre: proceso.nombre, estado: proceso.estadoLevantamiento })
      .from(proceso),
    db
      .select({
        id: sesion.id,
        procesoId: sesion.procesoId,
        titulo: sesion.titulo,
        fecha: sesion.fecha,
        origen: sesion.origen,
        segundos: sql<number | null>`(select sum(${transcripcion.duracionSegundos}) from ${transcripcion} where ${transcripcion.sesionId} = ${sesion.id})`.mapWith(
          (v) => (v === null ? null : Number(v)),
        ),
      })
      .from(sesion)
      // Las entrevistas con Map también crean una sesión: su tiempo se cuenta desde la conversación.
      .where(and(gte(sesion.fecha, desde), lt(sesion.fecha, hasta), ne(sesion.origen, "entrevista"))),
    db
      .select({
        id: entrevista.id,
        areaId: persona.areaId,
        cargo: cargo.nombre,
        procesoId: entrevista.procesoId,
        estado: entrevista.estado,
        creadoEn: entrevista.creadoEn,
        enviadaEn: entrevista.enviadaEn,
        completadaEn: entrevista.completadaEn,
        retomarEn: entrevista.retomarEn,
        fechas: sql<string[]>`jsonb_path_query_array(${entrevista.mensajes}, '$[*].en')`,
      })
      .from(entrevista)
      .innerJoin(persona, eq(persona.id, entrevista.personaId))
      .leftJoin(cargo, eq(cargo.id, persona.cargoId)),
    db
      .select({ areaId: envio.areaId, asunto: envio.asunto, en: envio.programadaPara, minutos: envio.minutos, enlace: envio.enlace })
      .from(envio)
      .where(and(eq(envio.canal, "meet"), isNotNull(envio.programadaPara), gte(envio.programadaPara, desde), lt(envio.programadaPara, hasta))),
  ]);

  const areaElegida = filtro.area ? areas.find((a) => a.codigo === filtro.area) : undefined;
  const incluye = (areaId: string) => !areaElegida || areaId === areaElegida.id;
  const areaPorId = new Map(areas.map((a) => [a.id, a]));
  const procesoPorId = new Map(procesos.map((p) => [p.id, p]));
  const enMes = (d: Date | null): d is Date => !!d && d >= desde && d < hasta;

  const filas = new Map<string, FilaArea>(
    areas.filter((a) => incluye(a.id)).map((a) => [
      a.id,
      { codigo: a.codigo, nombre: a.nombre, procesos: 0, levantados: 0, enCurso: 0, convocadas: 0, completadas: 0, minutos: 0, cumplimientoProcesos: 0, cumplimientoEntrevistas: 0 },
    ]),
  );

  for (const p of procesos) {
    const f = filas.get(p.areaId);
    if (!f) continue;
    f.procesos++;
    if (p.estado && LEVANTADO.has(p.estado)) f.levantados++;
    else if (p.estado) f.enCurso++;
  }

  const eventos: EventoCalendario[] = [];
  const informe: Tabla = { nombre: "informe", columnas: ["Tipo", "Área", "Proceso", "Detalle", "Fecha", "Minutos", "Estado"], filas: [] };
  const fechaInforme = (d: Date) => d.toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: "America/Bogota" });

  const serie = new Map<string, PuntoDia>(diasDelMes(filtro.anio, filtro.mes).map((dia) => [dia, { dia, minutos: 0, sesiones: 0, entrevistas: 0 }]));
  const sumarAlDia = (dia: string, minutos: number, tipo: "sesiones" | "entrevistas") => {
    const p = serie.get(dia);
    if (!p) return;
    p.minutos += minutos;
    p[tipo] += minutos;
  };

  let minutosSesiones = 0;
  let sesionesSinDuracion = 0;
  for (const s of sesiones) {
    const p = procesoPorId.get(s.procesoId);
    if (!p) continue;
    const f = filas.get(p.areaId);
    if (!f) continue;
    const minutos = s.segundos ? Math.round(s.segundos / 60) : 0;
    if (!s.segundos) sesionesSinDuracion++;
    minutosSesiones += minutos;
    f.minutos += minutos;
    sumarAlDia(diaBogota(s.fecha), minutos, "sesiones");
    eventos.push({ tipo: "sesion", en: s.fecha, titulo: `${p.codigo} · ${s.titulo}`, area: f.codigo, enlace: `/procesos/${p.codigo}` });
    informe.filas.push(["Sesión", f.nombre, `${p.codigo} ${p.nombre}`, `${s.titulo} (${ORIGEN_SESION[s.origen] ?? s.origen})`, fechaInforme(s.fecha), minutos, s.segundos ? "" : "sin duración"]);
  }

  let minutosEntrevistas = 0;
  for (const e of entrevistas) {
    const f = filas.get(e.areaId);
    if (!f) continue;
    const a = areaPorId.get(e.areaId)!;
    const p = e.procesoId ? procesoPorId.get(e.procesoId) : undefined;
    const quien = e.cargo ?? "Persona del área";
    const enlace = `/areas/${a.codigo}/entrevistas/${e.id}`;
    const convocada = e.enviadaEn ?? e.creadoEn;
    if (enMes(convocada)) {
      f.convocadas++;
      eventos.push({ tipo: "convocatoria", en: convocada, titulo: `${quien}${p ? ` · ${p.codigo}` : ""}`, area: a.codigo, enlace });
    }
    let minutos = 0;
    for (const [dia, m] of minutosPorDia((e.fechas ?? []).filter((x) => enMes(new Date(x))))) {
      minutos += m;
      sumarAlDia(dia, m, "entrevistas");
    }
    minutosEntrevistas += minutos;
    f.minutos += minutos;
    if (enMes(e.completadaEn)) {
      f.completadas++;
      eventos.push({ tipo: "entrevista", en: e.completadaEn, titulo: `${quien}${p ? ` · ${p.codigo}` : ""}`, area: a.codigo, enlace });
    }
    if (enMes(e.retomarEn)) {
      eventos.push({ tipo: "retomar", en: e.retomarEn, titulo: quien, area: a.codigo, enlace });
    }
    if (minutos || enMes(convocada) || enMes(e.completadaEn)) {
      informe.filas.push([
        "Entrevista con Map",
        a.nombre,
        p ? `${p.codigo} ${p.nombre}` : "",
        quien,
        fechaInforme(e.completadaEn ?? convocada),
        minutos,
        ESTADO_ENTREVISTA[e.estado] ?? e.estado,
      ]);
    }
  }

  for (const r of reuniones) {
    const f = filas.get(r.areaId);
    if (!f || !r.en) continue;
    eventos.push({ tipo: "reunion", en: r.en, titulo: r.asunto ?? "Reunión", area: f.codigo, enlace: r.enlace ?? undefined });
    informe.filas.push(["Reunión de Meet", f.nombre, "", r.asunto ?? "", fechaInforme(r.en), r.minutos ?? 0, "programada"]);
  }

  const porArea = [...filas.values()].map((f) => ({
    ...f,
    cumplimientoProcesos: porcentaje(f.levantados, f.procesos),
    cumplimientoEntrevistas: porcentaje(f.completadas, f.convocadas),
  }));
  const suma = (k: keyof FilaArea) => porArea.reduce((t, f) => t + (f[k] as number), 0);

  return {
    areas,
    areaElegida: areaElegida ?? null,
    desde,
    hasta,
    resumen: {
      minutos: minutosSesiones + minutosEntrevistas,
      minutosSesiones,
      minutosEntrevistas,
      sesionesSinDuracion,
      convocadas: suma("convocadas"),
      completadas: suma("completadas"),
      cumplimientoEntrevistas: porcentaje(suma("completadas"), suma("convocadas")),
      procesos: suma("procesos"),
      levantados: suma("levantados"),
      cumplimientoProcesos: porcentaje(suma("levantados"), suma("procesos")),
      areasConActividad: porArea.filter((f) => f.minutos > 0 || f.completadas > 0 || f.convocadas > 0).length,
      areasTotal: porArea.length,
    },
    porArea,
    serie: [...serie.values()],
    eventos,
    informe,
  };
}
