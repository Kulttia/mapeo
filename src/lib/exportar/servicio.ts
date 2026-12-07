import { asc, count, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { fichaVigente } from "@/lib/levantamiento/servicio";
import { normalizarMapa, type ContenidoMapa } from "@/lib/mapa/servicio";
import { contextoPrivacidad } from "@/lib/privacidad/contexto";
import type { DatosExportacion } from "./tablas";

const { area, proceso, sesion, cargo, mapaArea } = schema;

/** Carga lo mismo que muestra el mapa del área: levantamiento vigente de cada proceso y último mapa. */
export async function datosExportacion(codigoArea: string): Promise<DatosExportacion | null> {
  const [a] = await db.select().from(area).where(eq(area.codigo, codigoArea));
  if (!a) return null;
  const [procesos, cargos, [mapa]] = await Promise.all([
    db.select().from(proceso).where(eq(proceso.areaId, a.id)).orderBy(asc(proceso.codigo)),
    db.select({ nombre: cargo.nombre, descripcion: cargo.descripcion }).from(cargo).where(eq(cargo.areaId, a.id)),
    db.select().from(mapaArea).where(eq(mapaArea.areaId, a.id)).orderBy(desc(mapaArea.version)).limit(1),
  ]);
  const conDatos = await Promise.all(
    procesos.map(async (p) => {
      const [[{ total }], vigente] = await Promise.all([
        db.select({ total: count(sesion.id) }).from(sesion).where(eq(sesion.procesoId, p.id)),
        fichaVigente(p.id),
      ]);
      return {
        codigo: p.codigo,
        nombre: p.nombre,
        macroproceso: p.macroproceso,
        dueno: p.dueno,
        estadoLevantamiento: p.estadoLevantamiento,
        sesiones: Number(total),
        ficha: vigente?.contenido ?? null,
      };
    }),
  );
  const oportunidades = mapa ? normalizarMapa(mapa.contenido as ContenidoMapa).mapa.oportunidades : [];
  return {
    area: { codigo: a.codigo, nombre: a.nombre },
    procesos: conDatos,
    cargos,
    oportunidades,
    privacidad: await contextoPrivacidad(a.id),
  };
}
