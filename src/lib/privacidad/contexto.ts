import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ContextoPrivacidad } from "./por-cargo";

const { cargo, persona, usuario, membresia, proceso, sesion } = schema;

/**
 * Personas del área que no deben aparecer por nombre fuera de la revisión: las
 * entrevistadas (con su cargo), los usuarios del área y los participantes de las sesiones.
 * Cargos de una sola persona: los que tienen exactamente una persona registrada.
 */
export async function contextoPrivacidad(areaId: string): Promise<ContextoPrivacidad> {
  const [cargos, personas, usuarios, procesos] = await Promise.all([
    db.select({ id: cargo.id, nombre: cargo.nombre }).from(cargo).where(eq(cargo.areaId, areaId)),
    db.select({ nombre: persona.nombre, cargoId: persona.cargoId }).from(persona).where(eq(persona.areaId, areaId)),
    db
      .select({ nombre: usuario.nombre, cargo: usuario.cargo })
      .from(usuario)
      .innerJoin(membresia, eq(membresia.usuarioId, usuario.id))
      .where(eq(membresia.areaId, areaId)),
    db.select({ id: proceso.id }).from(proceso).where(eq(proceso.areaId, areaId)),
  ]);
  const sesiones = procesos.length
    ? await db.select({ participantes: sesion.participantes }).from(sesion).where(inArray(sesion.procesoId, procesos.map((p) => p.id)))
    : [];

  const nombreCargo = new Map(cargos.map((c) => [c.id, c.nombre]));
  const lista = new Map<string, { nombre: string; cargo: string | null }>();
  const agregar = (nombre: string, cargoNombre: string | null) => {
    const clave = nombre.trim().toLowerCase();
    if (!clave) return;
    const previo = lista.get(clave);
    if (!previo || (!previo.cargo && cargoNombre)) lista.set(clave, { nombre: nombre.trim(), cargo: cargoNombre });
  };
  for (const p of personas) agregar(p.nombre, p.cargoId ? (nombreCargo.get(p.cargoId) ?? null) : null);
  for (const u of usuarios) agregar(u.nombre, u.cargo);

  // Los hablantes de las entrevistas ya son cargos (o "Map"): no son nombres de personas.
  const noPersonas = new Set(["map", ...cargos.map((c) => c.nombre.toLowerCase())]);
  for (const s of sesiones) for (const n of s.participantes) if (!noPersonas.has(n.trim().toLowerCase())) agregar(n, null);

  const conteo = new Map<string, number>();
  for (const p of personas) if (p.cargoId) conteo.set(p.cargoId, (conteo.get(p.cargoId) ?? 0) + 1);
  const cargosUnipersonales = [...conteo.entries()].filter(([, n]) => n === 1).map(([id]) => nombreCargo.get(id)!).filter(Boolean);

  return { personas: [...lista.values()], cargosUnipersonales };
}
