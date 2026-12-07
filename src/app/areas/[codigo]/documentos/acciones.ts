"use server";

import { exigirSesion } from "@/lib/autorizacion";
import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { db, schema } from "@/db";
import { TIPOS_DOCUMENTO, type TipoDocumento } from "@/lib/documentos/tipos";
import { cambiarVigencia, subirDocumento } from "@/lib/documentos/servicio";
import { usuarioActual } from "@/lib/google/sesion";
import { verificarClavePiloto } from "@/lib/piloto";

export type EstadoDocumento = { error?: string; ok?: string } | null;

async function areaPorCodigo(codigo: string) {
  const [a] = await db.select().from(schema.area).where(eq(schema.area.codigo, codigo));
  if (!a) throw new Error("El área no existe.");
  return a;
}

export async function subir(codigo: string, _prev: EstadoDocumento, form: FormData): Promise<EstadoDocumento> {
  await exigirSesion();
  const errorClave = verificarClavePiloto(form.get("clave"));
  if (errorClave) return { error: errorClave };

  const archivo = form.get("archivo");
  if (!(archivo instanceof File) || !archivo.size) return { error: "Elige el archivo." };
  const tipo = String(form.get("tipo") ?? "");
  if (!Object.hasOwn(TIPOS_DOCUMENTO, tipo)) return { error: "Elige el tipo de documento." };
  const titulo = String(form.get("titulo") ?? "").trim() || archivo.name.replace(/\.[^.]+$/, "");
  const fecha = String(form.get("vigenteDesde") ?? "");
  if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { error: "La fecha no es válida." };

  try {
    const a = await areaPorCodigo(codigo);
    const d = await subirDocumento({
      areaId: a.id,
      tipo: tipo as TipoDocumento,
      titulo,
      nombreArchivo: archivo.name,
      datos: new Uint8Array(await archivo.arrayBuffer()),
      vigenteDesde: fecha ? new Date(`${fecha}T12:00:00-05:00`) : null,
      usuario: await usuarioActual(),
    });
    refresh();
    return { ok: `"${d.titulo}" quedó cargado (${(d.textoExtraido ?? "").length.toLocaleString("es-CO")} caracteres de texto).` };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "No se pudo cargar el documento." };
  }
}

export async function marcarVigencia(codigo: string, id: string, vigente: boolean) {
  await exigirSesion();
  const a = await areaPorCodigo(codigo);
  await cambiarVigencia({ id, areaId: a.id, vigente, usuario: await usuarioActual() });
  refresh();
}
