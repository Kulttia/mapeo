import { and, desc, eq, getTableColumns, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { nombreSeguro } from "../entrevista/adjuntos";
import { contextoDocumentos, extraerTexto, type TipoDocumento } from "./extraer";
import { formatoDe, revisarDocumento, type ArchivoRepositorio } from "./repositorio";

const { area, documento, auditoria, adjunto, entrevista, persona, cargo, proceso } = schema;

/** Columnas del documento sin el archivo en base64 (pesado), con un indicador de si está. */
const columnasDocumento = Object.fromEntries(
  Object.entries(getTableColumns(documento)).filter(([k]) => k !== "contenido"),
) as Omit<ReturnType<typeof getTableColumns<typeof documento>>, "contenido">;
const conArchivo = <T extends typeof documento.contenido | typeof schema.adjunto.contenido>(c: T) => sql<boolean>`${c} is not null`;
const columnasLista = { ...columnasDocumento, conArchivo: conArchivo(documento.contenido) };

export async function cargarDocumentos(codigoArea: string) {
  const [a] = await db.select().from(area).where(eq(area.codigo, codigoArea));
  if (!a) return null;
  const docs = await db
    .select(columnasLista)
    .from(documento)
    .where(eq(documento.areaId, a.id))
    .orderBy(desc(documento.vigente), desc(documento.creadoEn));
  return { area: a, documentos: docs };
}

export async function subirDocumento(e: {
  areaId: string;
  tipo: TipoDocumento;
  titulo: string;
  nombreArchivo: string;
  datos: Uint8Array;
  vigenteDesde: Date | null;
  usuario: string | null;
}) {
  const nombre = nombreSeguro(e.nombreArchivo);
  const problema = revisarDocumento(nombre, e.datos.byteLength);
  if (problema) throw new Error(problema);
  const texto = await extraerTexto(nombre, e.datos);
  const [d] = await db
    .insert(documento)
    .values({
      areaId: e.areaId,
      tipo: e.tipo,
      titulo: e.titulo,
      archivo: nombre,
      textoExtraido: texto,
      contenido: Buffer.from(e.datos).toString("base64"),
      tamano: e.datos.byteLength,
      vigenteDesde: e.vigenteDesde,
    })
    .returning();
  await db.insert(auditoria).values({
    usuarioCorreo: e.usuario,
    accion: "subir_documento",
    entidad: "documento",
    entidadId: d.id,
    detalle: { tipo: e.tipo, archivo: nombre, bytes: e.datos.byteLength, caracteres: texto.length },
  });
  return d;
}

export async function cambiarVigencia(e: { id: string; areaId: string; vigente: boolean; usuario: string | null }) {
  const r = await db
    .update(documento)
    .set({ vigente: e.vigente })
    .where(and(eq(documento.id, e.id), eq(documento.areaId, e.areaId)))
    .returning();
  if (!r.length) throw new Error("El documento no pertenece a esta área.");
  await db.insert(auditoria).values({
    usuarioCorreo: e.usuario,
    accion: e.vigente ? "documento_vigente" : "documento_no_vigente",
    entidad: "documento",
    entidadId: e.id,
  });
}

/** Contexto de los documentos vigentes del área para la IA (o null si no hay). */
export async function contextoDelArea(areaId: string) {
  const docs = await db
    .select({ tipo: documento.tipo, titulo: documento.titulo, texto: documento.textoExtraido, vigenteDesde: documento.vigenteDesde })
    .from(documento)
    .where(and(eq(documento.areaId, areaId), eq(documento.vigente, true)))
    .orderBy(desc(documento.creadoEn));
  return contextoDocumentos(docs);
}

/**
 * Repositorio del área: documentos del equipo y archivos adjuntos en las entrevistas.
 * De los adjuntos se muestra el cargo, nunca el nombre de la persona entrevistada.
 */
export async function cargarRepositorio(codigoArea: string) {
  const [a] = await db.select().from(area).where(eq(area.codigo, codigoArea));
  if (!a) return null;
  const [docs, adjuntos, procesos] = await Promise.all([
    db.select(columnasLista).from(documento).where(eq(documento.areaId, a.id)),
    db
      .select({
        id: adjunto.id,
        entrevistaId: entrevista.id,
        nombre: adjunto.nombre,
        tamano: adjunto.tamano,
        texto: adjunto.textoExtraido,
        creadoEn: adjunto.creadoEn,
        conArchivo: conArchivo(adjunto.contenido),
        cargo: cargo.nombre,
        procesoId: proceso.id,
        procesoCodigo: proceso.codigo,
        procesoNombre: proceso.nombre,
      })
      .from(adjunto)
      .innerJoin(entrevista, eq(adjunto.entrevistaId, entrevista.id))
      .innerJoin(persona, eq(entrevista.personaId, persona.id))
      .leftJoin(cargo, eq(persona.cargoId, cargo.id))
      .leftJoin(proceso, eq(entrevista.procesoId, proceso.id))
      .where(eq(persona.areaId, a.id)),
    db.select({ id: proceso.id, codigo: proceso.codigo, nombre: proceso.nombre }).from(proceso).where(eq(proceso.areaId, a.id)).orderBy(proceso.codigo),
  ]);

  const archivos: ArchivoRepositorio[] = [
    ...docs.map((d) => ({
      id: d.id,
      origen: "equipo" as const,
      titulo: d.titulo,
      archivo: nombreSeguro(d.archivo),
      formato: formatoDe(d.archivo),
      tipoDocumento: d.tipo,
      tamano: d.tamano,
      creadoEn: d.creadoEn,
      vigente: d.vigente,
      vigenteDesde: d.vigenteDesde,
      cargo: null,
      proceso: null,
      descarga: d.conArchivo ? `/areas/${a.codigo}/repositorio/documentos/${d.id}` : null,
      texto: d.textoExtraido,
    })),
    ...adjuntos.map((j) => ({
      id: j.id,
      origen: "entrevista" as const,
      titulo: j.nombre,
      archivo: nombreSeguro(j.nombre),
      formato: formatoDe(j.nombre),
      tipoDocumento: null,
      tamano: j.tamano,
      creadoEn: j.creadoEn,
      vigente: null,
      vigenteDesde: null,
      cargo: j.cargo,
      proceso: j.procesoId ? { id: j.procesoId, codigo: j.procesoCodigo!, nombre: j.procesoNombre! } : null,
      descarga: j.conArchivo ? `/areas/${a.codigo}/entrevistas/${j.entrevistaId}/adjuntos/${j.id}` : null,
      texto: j.texto,
    })),
  ].sort((x, y) => y.creadoEn.getTime() - x.creadoEn.getTime());

  return { area: a, archivos, procesos };
}

/** Archivo original de un documento del equipo, solo si es del área pedida. */
export async function documentoParaDescargar(codigoArea: string, id: string) {
  const [fila] = await db
    .select({ archivo: documento.archivo, contenido: documento.contenido })
    .from(documento)
    .innerJoin(area, eq(documento.areaId, area.id))
    .where(and(eq(documento.id, id), eq(area.codigo, codigoArea)));
  return fila ?? null;
}
