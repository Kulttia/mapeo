"use server";

import { exigirSesion } from "@/lib/autorizacion";
import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { db, schema } from "@/db";
import { confirmado, SIN_CONFIRMAR } from "@/lib/convocatoria/confirmacion";
import { actualizarContacto, agendarReunion, enviarEnlacePorCorreo, registrarWhatsapp } from "@/lib/convocatoria/servicio";
import { enlaceEntrevista } from "@/lib/entrevista/servicio";
import { usuarioActual } from "@/lib/google/sesion";
import { desconectar } from "@/lib/google/oauth";
import { redactarConvocatoria } from "@/lib/ia/convocatoria";
import { origenActual } from "@/lib/origen";
import { verificarClavePiloto } from "@/lib/piloto";

export type EstadoConvocatoria = { error?: string; ok?: string; asunto?: string; cuerpo?: string } | null;

const texto = (form: FormData, k: string) => String(form.get(k) ?? "").trim();
const mensaje = (err: unknown) => (err instanceof Error ? err.message : String(err));

async function areaPorCodigo(codigo: string) {
  const [a] = await db.select().from(schema.area).where(eq(schema.area.codigo, codigo));
  if (!a) throw new Error("El área no existe.");
  return a;
}

async function exigirUsuario() {
  const u = await usuarioActual();
  if (!u) throw new Error("Tu sesión venció. Vuelve a ingresar.");
  return u;
}

export async function guardarContacto(codigo: string, personaId: string, _prev: EstadoConvocatoria, form: FormData): Promise<EstadoConvocatoria> {
  await exigirSesion();
  try {
    const a = await areaPorCodigo(codigo);
    await actualizarContacto({ personaId, areaId: a.id, correo: texto(form, "correo"), telefono: texto(form, "telefono"), usuario: await usuarioActual() });
  } catch (err) {
    return { error: mensaje(err) };
  }
  refresh();
  return { ok: "Contacto guardado." };
}

/** Propone el texto del correo con IA. No envía nada. */
export async function redactar(codigo: string, entrevistaId: string, _prev: EstadoConvocatoria, form: FormData): Promise<EstadoConvocatoria> {
  await exigirSesion();
  const errorClave = verificarClavePiloto(form.get("clave"));
  if (errorClave) return { error: errorClave };
  if (!process.env.ANTHROPIC_API_KEY) return { error: "Falta ANTHROPIC_API_KEY en este entorno." };
  try {
    const a = await areaPorCodigo(codigo);
    const [fila] = await db
      .select({ token: schema.entrevista.token, nombre: schema.persona.nombre, areaId: schema.persona.areaId, cargo: schema.cargo.nombre, proceso: schema.proceso.nombre })
      .from(schema.entrevista)
      .innerJoin(schema.persona, eq(schema.entrevista.personaId, schema.persona.id))
      .leftJoin(schema.cargo, eq(schema.persona.cargoId, schema.cargo.id))
      .leftJoin(schema.proceso, eq(schema.entrevista.procesoId, schema.proceso.id))
      .where(eq(schema.entrevista.id, entrevistaId));
    if (!fila || fila.areaId !== a.id) throw new Error("La entrevista no pertenece a esta área.");
    const r = await redactarConvocatoria({
      nombre: fila.nombre,
      cargo: fila.cargo ?? "tu cargo",
      proceso: fila.proceso ?? "el proceso",
      enlace: enlaceEntrevista(fila.token, await origenActual()),
    });
    return { asunto: r.datos.asunto, cuerpo: r.datos.cuerpo };
  } catch (err) {
    return { error: mensaje(err) };
  }
}

export async function enviarCorreoConfirmado(codigo: string, entrevistaId: string, _prev: EstadoConvocatoria, form: FormData): Promise<EstadoConvocatoria> {
  await exigirSesion();
  if (!confirmado(form)) return { error: SIN_CONFIRMAR };
  try {
    const a = await areaPorCodigo(codigo);
    await enviarEnlacePorCorreo({
      usuario: await exigirUsuario(),
      areaId: a.id,
      entrevistaId,
      para: texto(form, "para"),
      asunto: texto(form, "asunto"),
      cuerpo: String(form.get("cuerpo") ?? ""),
    });
  } catch (err) {
    return { error: mensaje(err) };
  }
  refresh();
  return { ok: "Correo enviado." };
}

export async function marcarWhatsapp(codigo: string, entrevistaId: string, celular: string) {
  await exigirSesion();
  try {
    const a = await areaPorCodigo(codigo);
    await registrarWhatsapp({ usuario: await usuarioActual(), areaId: a.id, entrevistaId, celular });
  } catch (err) {
    console.error("Registrar WhatsApp:", err);
  }
  refresh();
}

export async function agendarConfirmado(codigo: string, entrevistaId: string | null, _prev: EstadoConvocatoria, form: FormData): Promise<EstadoConvocatoria> {
  await exigirSesion();
  if (!confirmado(form)) return { error: SIN_CONFIRMAR };
  try {
    const a = await areaPorCodigo(codigo);
    const r = await agendarReunion({
      usuario: await exigirUsuario(),
      areaId: a.id,
      entrevistaId,
      titulo: texto(form, "titulo"),
      descripcion: String(form.get("descripcion") ?? ""),
      fecha: texto(form, "fecha"),
      hora: texto(form, "hora"),
      minutos: Number(texto(form, "minutos")),
      invitados: texto(form, "invitados").split(/[\s,;]+/).filter(Boolean),
    });
    refresh();
    return { ok: r.enlaceMeet ? `Reunión creada. Meet: ${r.enlaceMeet}` : "Reunión creada en tu calendario." };
  } catch (err) {
    return { error: mensaje(err) };
  }
}

export async function desconectarGoogle() {
  await exigirSesion();
  const u = await usuarioActual();
  if (u) await desconectar(u);
  refresh();
}
