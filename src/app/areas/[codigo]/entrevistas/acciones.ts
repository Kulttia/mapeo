"use server";

import { exigirSesion } from "@/lib/autorizacion";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { GuionEntrevista } from "@/db/schema";
import { actualizarGuion, crearEntrevista } from "@/lib/entrevista/servicio";
import { verificarClavePiloto } from "@/lib/piloto";
import { COOKIE_SESION, verificarToken } from "@/lib/sesion";

export type EstadoAnalista = { error?: string; ok?: string } | null;

async function usuarioActual() {
  return (await verificarToken((await cookies()).get(COOKIE_SESION)?.value)) ?? null;
}

/** Crea la persona y su entrevista; la IA propone el guion. Gasta API: pide la clave del piloto. */
export async function nuevaEntrevista(codigoArea: string, _prev: EstadoAnalista, form: FormData): Promise<EstadoAnalista> {
  await exigirSesion();
  const errorClave = verificarClavePiloto(form.get("clave"));
  if (errorClave) return { error: errorClave };
  if (!process.env.ANTHROPIC_API_KEY) return { error: "Falta ANTHROPIC_API_KEY en este entorno." };

  const nombre = String(form.get("nombre") ?? "").trim();
  const cargoId = String(form.get("cargoId") ?? "");
  const procesoId = String(form.get("procesoId") ?? "");
  if (!nombre) return { error: "Escribe el nombre de la persona." };
  if (!cargoId || !procesoId) return { error: "Elige el cargo y el proceso." };

  const [a] = await db.select().from(schema.area).where(eq(schema.area.codigo, codigoArea));
  if (!a) return { error: "El área no existe." };

  let id: string;
  try {
    id = (await crearEntrevista({ areaId: a.id, nombre, cargoId, procesoId, usuario: await usuarioActual() })).id;
  } catch (err) {
    console.error("Crear entrevista:", err);
    return { error: err instanceof Error ? err.message : "No se pudo crear la entrevista." };
  }
  redirect(`/areas/${codigoArea}/entrevistas/${id}`);
}

export async function guardarGuion(id: string, _prev: EstadoAnalista, form: FormData): Promise<EstadoAnalista> {
  await exigirSesion();
  const errorClave = verificarClavePiloto(form.get("clave"));
  if (errorClave) return { error: errorClave };

  const temas = form.getAll("tema").map(String);
  const preguntas = form
    .getAll("pregunta")
    .map(String)
    .map((pregunta, i) => ({ tema: (temas[i] ?? "").trim(), pregunta: pregunta.trim() }))
    .filter((p) => p.pregunta);
  const guion: GuionEntrevista = {
    cargo: String(form.get("cargo") ?? "").trim(),
    proposito: String(form.get("proposito") ?? "").trim(),
    preguntas,
  };
  if (!guion.proposito) return { error: "El propósito no puede quedar vacío." };
  if (preguntas.length < 3) return { error: "Deja al menos tres preguntas." };

  try {
    await actualizarGuion(id, guion, await usuarioActual());
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
  refresh();
  return { ok: "Guion guardado." };
}
