"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { ErrorVisible } from "@/lib/entrevista/reglas";
import { aceptarConsentimiento, completarEntrevista, pausar, responder, retomar, subirAdjunto } from "@/lib/entrevista/servicio";
import { completarProcesamiento, iniciarProcesamiento } from "@/lib/levantamiento/servicio";

/**
 * Acciones de la pantalla pública de entrevista. No piden sesión: el token del enlace
 * es la llave y cada acción lo valida en el servidor.
 */

export type EstadoEntrevista = { error?: string } | null;

/** Solo se muestran los mensajes pensados para la persona; el detalle técnico queda en el registro. */
function mensajeError(err: unknown) {
  console.error("Entrevista:", err);
  if (err instanceof ErrorVisible) return err.message;
  return "Map no pudo responder en este momento. Lo que escribiste quedó guardado; intenta de nuevo.";
}

export async function aceptar(token: string, _prev: EstadoEntrevista, form: FormData): Promise<EstadoEntrevista> {
  if (form.get("acepto") !== "on") return { error: "Para empezar necesitas aceptar el aviso de tratamiento de datos." };
  try {
    await aceptarConsentimiento(token);
  } catch (err) {
    return { error: mensajeError(err) };
  }
  refresh();
  return null;
}

export async function enviar(token: string, _prev: EstadoEntrevista, form: FormData): Promise<EstadoEntrevista> {
  const intencion = String(form.get("intencion") ?? "responder");
  try {
    if (intencion === "cerrar") await responder(token, { texto: null, pedirCierre: true });
    else if (intencion === "reintentar") await responder(token, { texto: null, pedirCierre: false });
    else await responder(token, { texto: String(form.get("texto") ?? ""), pedirCierre: false });
  } catch (err) {
    refresh();
    return { error: mensajeError(err) };
  }
  refresh();
  return null;
}

export async function confirmar(token: string): Promise<EstadoEntrevista> {
  try {
    const { procesoId } = await completarEntrevista(token);
    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const e = await iniciarProcesamiento(procesoId);
        after(() => completarProcesamiento(e.id).catch((err) => console.error("Levantamiento IA falló", err)));
      } catch {
        // Si ya hay una corrida en curso, el analista la lanza desde el proceso.
      }
    }
  } catch (err) {
    return { error: mensajeError(err) };
  }
  refresh();
  return null;
}

/** La persona adjunta un archivo; Map lo mira y pregunta por él. */
export async function adjuntar(token: string, _prev: EstadoEntrevista, form: FormData): Promise<EstadoEntrevista> {
  const archivo = form.get("archivo");
  if (!(archivo instanceof File) || !archivo.size) return { error: "Elige el archivo." };
  try {
    await subirAdjunto(token, { nombre: archivo.name, tipo: archivo.type, datos: new Uint8Array(await archivo.arrayBuffer()) });
  } catch (err) {
    refresh();
    return { error: mensajeError(err) };
  }
  refresh();
  return null;
}

/** Pausa la entrevista. La fecha para retomar es opcional (hora de Colombia). */
export async function pausarEntrevista(token: string, _prev: EstadoEntrevista, form: FormData): Promise<EstadoEntrevista> {
  const fecha = String(form.get("fecha") ?? "");
  const hora = String(form.get("hora") ?? "") || "09:00";
  let retomarEn: Date | null = null;
  if (fecha) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) return { error: "La fecha no es válida." };
    retomarEn = new Date(`${fecha}T${hora}:00-05:00`);
    if (Number.isNaN(retomarEn.getTime()) || retomarEn.getTime() < Date.now()) return { error: "Elige una fecha que no haya pasado." };
  }
  try {
    await pausar(token, retomarEn);
  } catch (err) {
    return { error: mensajeError(err) };
  }
  refresh();
  return null;
}

export async function retomarEntrevista(token: string): Promise<EstadoEntrevista> {
  try {
    await retomar(token);
  } catch (err) {
    return { error: mensajeError(err) };
  }
  refresh();
  return null;
}
