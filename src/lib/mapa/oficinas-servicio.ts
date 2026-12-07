import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoPrivacidad } from "@/lib/privacidad/contexto";
import { mapaPorCargo } from "@/lib/privacidad/mapa";
import { cargarArea } from "./servicio";
import { contarPorCargo, depurarRelaciones, type Oficina } from "./oficinas";

const { area, cargo, persona, entrevista } = schema;

/**
 * Una oficina por área. Personas solo como conteo por cargo y relaciones leídas por cargo
 * (mapaPorCargo), igual que el mapa de flujo: aquí no aparece ningún nombre de persona.
 */
export async function cargarOficina(codigo: string): Promise<Oficina | null> {
  const datos = await cargarArea(codigo);
  if (!datos) return null;
  const { area: a, procesos, mapa } = datos;

  const [cargos, personas, entrevistas] = await Promise.all([
    db.select({ id: cargo.id, nombre: cargo.nombre }).from(cargo).where(eq(cargo.areaId, a.id)),
    db.select({ id: persona.id, cargoId: persona.cargoId }).from(persona).where(eq(persona.areaId, a.id)),
    db
      .select({ procesoId: entrevista.procesoId, estado: entrevista.estado })
      .from(entrevista)
      .innerJoin(persona, eq(persona.id, entrevista.personaId))
      .where(eq(persona.areaId, a.id)),
  ]);

  const m = mapa ? mapaPorCargo(mapa.contenido.mapa, await contextoPrivacidad(a.id)) : null;
  const completadas = entrevistas.filter((e) => e.estado === "completada");

  return {
    codigo: a.codigo,
    nombre: a.nombre,
    procesos: procesos.map((p) => ({
      codigo: p.codigo,
      nombre: p.nombre,
      levantamiento: p.estadoLevantamiento,
      modelo: p.estadoModelo,
      actividades: p.levantamiento?.actividades.length ?? 0,
      entrevistas: completadas.filter((e) => e.procesoId === p.id).length,
    })),
    cargos: contarPorCargo(cargos, personas),
    relaciones: depurarRelaciones(
      (m?.relaciones ?? []).map((r) => ({ origen: r.origen, destino: r.destino, objeto: r.objeto, certeza: r.certeza })),
      procesos.map((p) => p.codigo),
    ),
    entrevistas: { completadas: completadas.length, total: entrevistas.length },
    mapaVersion: mapa?.version ?? null,
  };
}

/** Todas las áreas como oficinas, en orden alfabético. */
export async function cargarOficinas(): Promise<Oficina[]> {
  const areas = await db.select({ codigo: area.codigo }).from(area).orderBy(asc(area.nombre));
  const oficinas = await Promise.all(areas.map((a) => cargarOficina(a.codigo)));
  return oficinas.filter((o): o is Oficina => o !== null);
}
