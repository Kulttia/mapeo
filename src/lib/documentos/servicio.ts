import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoDocumentos, extraerTexto, type TipoDocumento } from "./extraer";

const { area, documento, auditoria } = schema;

export async function cargarDocumentos(codigoArea: string) {
  const [a] = await db.select().from(area).where(eq(area.codigo, codigoArea));
  if (!a) return null;
  const docs = await db.select().from(documento).where(eq(documento.areaId, a.id)).orderBy(desc(documento.vigente), desc(documento.creadoEn));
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
  const texto = await extraerTexto(e.nombreArchivo, e.datos);
  const [d] = await db
    .insert(documento)
    .values({ areaId: e.areaId, tipo: e.tipo, titulo: e.titulo, archivo: e.nombreArchivo, textoExtraido: texto, vigenteDesde: e.vigenteDesde })
    .returning();
  await db.insert(auditoria).values({
    usuarioCorreo: e.usuario,
    accion: "subir_documento",
    entidad: "documento",
    entidadId: d.id,
    detalle: { tipo: e.tipo, archivo: e.nombreArchivo, caracteres: texto.length },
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
